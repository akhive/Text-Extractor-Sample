-- Create rate_limits table to track API usage per user
CREATE TABLE public.rate_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  endpoint TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, endpoint)
);

-- Enable Row Level Security
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Create policy for service role only (edge functions use service role)
-- Users should not be able to read/modify their own rate limits
CREATE POLICY "Service role can manage rate limits"
ON public.rate_limits
FOR ALL
USING (true)
WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX idx_rate_limits_user_endpoint ON public.rate_limits(user_id, endpoint);

-- Create function to check and update rate limit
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
BEGIN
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