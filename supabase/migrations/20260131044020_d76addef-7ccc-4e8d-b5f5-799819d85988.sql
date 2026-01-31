-- Fix rate_limits RLS policy to deny all user access (service role bypasses RLS)
DROP POLICY IF EXISTS "Service role can manage rate limits" ON public.rate_limits;

CREATE POLICY "Deny all user access to rate limits"
ON public.rate_limits
FOR ALL
USING (false)
WITH CHECK (false);

-- Update check_rate_limit function to add service role validation
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_user_id UUID,
  p_endpoint TEXT,
  p_max_requests INTEGER DEFAULT 50,
  p_window_seconds INTEGER DEFAULT 3600
)
RETURNS TABLE(allowed BOOLEAN, current_count INTEGER, resets_at TIMESTAMP WITH TIME ZONE)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record rate_limits%ROWTYPE;
  v_window_start TIMESTAMP WITH TIME ZONE;
  v_jwt_role TEXT;
BEGIN
  -- Security check: Only allow service_role to call this function
  -- Regular authenticated users should not be able to invoke this directly
  BEGIN
    v_jwt_role := current_setting('request.jwt.claims', true)::json->>'role';
  EXCEPTION WHEN OTHERS THEN
    v_jwt_role := NULL;
  END;
  
  -- If called via RPC by a non-service-role, deny access
  -- Service role bypasses this check as it doesn't have JWT claims in the same way
  IF v_jwt_role IS NOT NULL AND v_jwt_role NOT IN ('service_role') THEN
    RAISE EXCEPTION 'Unauthorized: This function can only be called by service role';
  END IF;

  v_window_start := now() - (p_window_seconds || ' seconds')::interval;
  
  -- Try to get existing record
  SELECT * INTO v_record
  FROM rate_limits
  WHERE user_id = p_user_id AND endpoint = p_endpoint;
  
  IF v_record.id IS NULL THEN
    -- No record exists, create one
    INSERT INTO rate_limits (user_id, endpoint, request_count, window_start)
    VALUES (p_user_id, p_endpoint, 1, now())
    RETURNING * INTO v_record;
    
    RETURN QUERY SELECT true, 1, v_record.window_start + (p_window_seconds || ' seconds')::interval;
  ELSIF v_record.window_start < v_window_start THEN
    -- Window has expired, reset counter
    UPDATE rate_limits
    SET request_count = 1, window_start = now(), updated_at = now()
    WHERE id = v_record.id
    RETURNING * INTO v_record;
    
    RETURN QUERY SELECT true, 1, v_record.window_start + (p_window_seconds || ' seconds')::interval;
  ELSIF v_record.request_count >= p_max_requests THEN
    -- Rate limit exceeded
    RETURN QUERY SELECT false, v_record.request_count, v_record.window_start + (p_window_seconds || ' seconds')::interval;
  ELSE
    -- Increment counter
    UPDATE rate_limits
    SET request_count = request_count + 1, updated_at = now()
    WHERE id = v_record.id
    RETURNING * INTO v_record;
    
    RETURN QUERY SELECT true, v_record.request_count, v_record.window_start + (p_window_seconds || ' seconds')::interval;
  END IF;
END;
$$;

-- Add comment documenting security requirements
COMMENT ON FUNCTION public.check_rate_limit IS 'SECURITY CRITICAL: This function must only be called by edge functions with service role privileges. It validates rate limits per user/endpoint combination.';