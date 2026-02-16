import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Allowed origins for CORS - restrict to known domains
const ALLOWED_ORIGINS = [
  "https://extractorbyak.lovable.app",
  "https://id-preview--73811fc1-77f2-48ba-822a-cde537652fa4.lovable.app",
  "http://localhost:8080",
  "http://localhost:5173",
  "http://localhost:3000"
];

const getCorsHeaders = (origin: string | null) => {
  const isAllowed = origin && ALLOWED_ORIGINS.some(allowed => 
    origin === allowed || origin.endsWith('.lovable.app') || origin.endsWith('.lovableproject.com')
  );
  
  return {
    "Access-Control-Allow-Origin": isAllowed ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  };
};

// Structured error logging - avoids exposing sensitive details
const logError = (context: string, errorType?: string) => {
  console.error(JSON.stringify({
    context,
    errorType: errorType || "unknown",
    timestamp: new Date().toISOString()
  }));
};

// Normalize date strings to DD/MM/YYYY format
const normalizeDateToDDMMYYYY = (dateStr: string): string => {
  const cleaned = dateStr.trim();
  
  // Pattern: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  let match = cleaned.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    return `${day}/${month}/${match[3]}`;
  }
  
  // Pattern: DD/MM/YY or DD-MM-YY or DD.MM.YY
  match = cleaned.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    const year = parseInt(match[3]) > 50 ? `19${match[3]}` : `20${match[3]}`;
    return `${day}/${month}/${year}`;
  }
  
  // Pattern: YYYY/MM/DD or YYYY-MM-DD or YYYY.MM.DD
  match = cleaned.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
  if (match) {
    const day = match[3].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    return `${day}/${month}/${match[1]}`;
  }
  
  // Fallback: return original if no pattern matches
  return dateStr;
};

serve(async (req) => {
  const origin = req.headers.get("origin");
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authentication check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Authentication required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid authentication" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Rate limiting: 50 requests per hour per user
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: rateLimitData, error: rateLimitError } = await supabaseAdmin
      .rpc("check_rate_limit", {
        p_user_id: user.id,
        p_endpoint: "extract-text",
        p_max_requests: 200,
        p_window_seconds: 3600
      });

    if (rateLimitError) {
      logError("rate_limit_check", "database_error");
      // Continue processing if rate limit check fails (fail-open for availability)
    } else if (rateLimitData && rateLimitData.length > 0 && !rateLimitData[0].allowed) {
      const resetsAt = new Date(rateLimitData[0].resets_at).toISOString();
      return new Response(
        JSON.stringify({ 
          error: "Rate limit exceeded. Please try again later.",
          resets_at: resetsAt,
          current_count: rateLimitData[0].current_count
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { imageBase64 } = await req.json();

    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: "No image provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate base64 image format
    if (typeof imageBase64 !== "string" || !imageBase64.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,/)) {
      return new Response(
        JSON.stringify({ error: "Invalid image format. Supported formats: PNG, JPEG, WebP, GIF" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate image size (max 10MB after base64 encoding)
    const base64Data = imageBase64.split(",")[1] || "";
    const sizeInBytes = (base64Data.length * 3) / 4;
    const maxSizeInBytes = 10 * 1024 * 1024; // 10MB
    if (sizeInBytes > maxSizeInBytes) {
      return new Response(
        JSON.stringify({ error: "Image too large. Maximum size is 10MB" }),
        { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      logError("config", "missing_api_key");
      return new Response(
        JSON.stringify({ error: "Service configuration error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `You are an expert at extracting invoice data. Extract the following fields from tax invoices and POS receipts:
- Company Name (the name of the company issuing the invoice)
- Date (the invoice date)
- TRN Number (Tax Registration Number of the seller)
- Invoice Number (for POS bills/receipts: use the last 5 digits under the barcode OR the receipt number if no traditional invoice number exists)
- Description: Extract ONLY 5-6 item/material descriptions. Prefer the 5-6 highest-priced items if prices are visible. If prices are not available, select any 5-6 items randomly. Ignore all other items and pages. Format as a comma-separated list.
- Amount Before VAT (subtotal before tax)
- VAT Amount (IMPORTANT: If the invoice shows VAT as 0, 0.00, or indicates "No VAT", "Tax Exempt", "Zero Rated", or similar, return 0. Only return null if VAT information is completely missing from the invoice.)
- Total Amount

Return ONLY a valid JSON object with these exact keys:
{
  "companyName": "string or null",
  "date": "string or null",
  "trnNumber": "string or null", 
  "invoiceNumber": "string or null",
  "description": "string or null (comma-separated list of 5-6 items max)",
  "amountBeforeVat": "number or null",
  "vatAmount": "number, 0, or null (use 0 if invoice explicitly shows zero VAT; use null only if VAT info is missing)",
  "totalAmount": "number or null"
}

If a field cannot be found, use null. For amounts, extract numeric values only (no currency symbols).
Do not include any markdown formatting or explanation, just the JSON object.`
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract the invoice data from this image:"
              },
              {
                type: "image_url",
                image_url: {
                  url: imageBase64
                }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Usage limit reached. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      logError("ai_gateway", `http_${response.status}`);
      return new Response(
        JSON.stringify({ error: "Failed to process image" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "{}";
    
    // Parse the JSON response
    let invoiceData;
    try {
      // Clean up the response in case it has markdown code blocks
      const cleanContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      invoiceData = JSON.parse(cleanContent);
      
      // Normalize date to DD/MM/YYYY format
      if (invoiceData.date && typeof invoiceData.date === 'string') {
        invoiceData.date = normalizeDateToDDMMYYYY(invoiceData.date);
      }
      
      // Apply reverse VAT calculation from total amount (VAT-inclusive)
      // Only calculate if VAT amount is missing (null/undefined), NOT if it's explicitly 0
      // Formula: VAT = Total * 5 / 105 (floor to 2 decimals), Net = Total - VAT
      
      // Parse totalAmount - AI may return it as string or number
      let totalAmount: number | null = null;
      if (typeof invoiceData.totalAmount === 'number') {
        totalAmount = invoiceData.totalAmount;
      } else if (typeof invoiceData.totalAmount === 'string') {
        const parsed = parseFloat(invoiceData.totalAmount.replace(/[^0-9.-]/g, ''));
        totalAmount = isNaN(parsed) ? null : parsed;
      }
      
      // Parse vatAmount to check if it's explicitly set
      let existingVat: number | null = null;
      if (typeof invoiceData.vatAmount === 'number') {
        existingVat = invoiceData.vatAmount;
      } else if (typeof invoiceData.vatAmount === 'string') {
        const parsed = parseFloat(invoiceData.vatAmount.replace(/[^0-9.-]/g, ''));
        existingVat = isNaN(parsed) ? null : parsed;
      }
      
      // Only apply VAT calculation if VAT is null (missing), not if it's 0
      if (totalAmount !== null && totalAmount > 0 && existingVat === null) {
        // Calculate VAT = Total * 5 / 105, floor to 2 decimals
        const calculatedVatAmount = Math.floor((totalAmount * 5 / 105) * 100) / 100;
        const calculatedNetAmount = Math.round((totalAmount - calculatedVatAmount) * 100) / 100;
        
        // Override the AI-extracted values with calculated values
        invoiceData.totalAmount = totalAmount;
        invoiceData.amountBeforeVat = calculatedNetAmount;
        invoiceData.vatAmount = calculatedVatAmount;
        
        console.log(`VAT Calculation: Total=${totalAmount}, Net=${calculatedNetAmount}, VAT=${calculatedVatAmount}`);
      }
    } catch {
      logError("parse", "json_parse_error");
      invoiceData = {
        companyName: null,
        date: null,
        trnNumber: null,
        invoiceNumber: null,
        description: null,
        amountBeforeVat: null,
        vatAmount: null,
        totalAmount: null
      };
    }

    return new Response(
      JSON.stringify({ invoiceData }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    logError("general", error instanceof Error ? error.name : "unknown");
    return new Response(
      JSON.stringify({ error: "An error occurred while processing your request" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
