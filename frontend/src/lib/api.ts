import axios, { AxiosError } from "axios";

// Default local and dynamic production backend URL mapping
const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000, // 10 seconds timeout
  headers: {
    "Content-Type": "application/json",
  },
});

// Centralized interceptor to avoid double '/api/api' path duplications
apiClient.interceptors.request.use((config) => {
  if (config.url && config.url.startsWith("/api/")) {
    if (config.baseURL && (config.baseURL.endsWith("/api") || config.baseURL.endsWith("/api/"))) {
      config.url = config.url.replace(/^\/api/, "");
    }
  }
  return config;
});

// Centralized Arabic Error Translator for platform robustness
export function translateErrorMessage(error: any): string {
  if (!error) return "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.";

  // If it's a string, return directly
  if (typeof error === "string") return error;

  // Handle Axios specific response errors
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<any>;
    
    // Check for network connection offline or timeouts
    if (!axiosError.response) {
      if (axiosError.code === "ECONNABORTED" || axiosError.message.includes("timeout")) {
        return "عذراً، انتهت مهلة الاتصال بالخادم. يرجى التأكد من استقرار شبكة الإنترنت والمحاولة مرة أخرى.";
      }
      return "عذراً، تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت الخاص بك.";
    }

    const status = axiosError.response.status;
    const data = axiosError.response.data;

    // Handle standard API response status codes
    switch (status) {
      case 400:
        // Check if there are specific backend validation messages
        if (data?.error) return data.error;
        if (data?.otp) return "رمز التحقق المدخل غير صحيح أو غير صالح.";
        return "يرجى التحقق من صحة البيانات المدخلة والمحاولة مرة أخرى.";
      
      case 401:
        return "انتهت صلاحية الجلسة أو غير مصرح لك بالوصول. يرجى تسجيل الدخول مجدداً.";
      
      case 403:
        return "عذراً، ليس لديك الصلاحية الكافية للقيام بهذا الإجراء.";
      
      case 404:
        return "المورد المطلوب غير موجود أو تم حذفه.";
      
      case 409:
        // Handle unique constraint or duplicate validation failures
        if (data?.error) return data.error;
        return "هذا البريد الإلكتروني أو رقم الهاتف مسجل بالفعل في النظام لدينا.";
      
      case 429:
        return "لقد قمت بمحاولات كثيرة جداً في وقت قصير. يرجى الانتظار دقيقة واحدة ثم المحاولة مرة أخرى.";
      
      case 500:
        if (data?.error && data.error.includes("Redis")) {
          return "عذراً، خادم التفعيل والتحقق مؤقتاً غير متاح. يرجى إعادة المحاولة لاحقاً.";
        }
        return "حدث خطأ داخلي في الخادم. نحن نعمل على إصلاحه حالياً. يرجى المحاولة لاحقاً.";
      
      default:
        return data?.error || data?.message || "حدث خطأ أثناء معالجة طلبك. يرجى المحاولة لاحقاً.";
    }
  }

  return error.message || "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.";
}
