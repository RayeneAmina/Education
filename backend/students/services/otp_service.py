import random
import string
import json
from django.core.cache import cache

class OTPService:
    OTP_EXPIRATION = 600  # 10 minutes
    MAX_OTP_ATTEMPTS = 5
    OTP_RESEND_COOLDOWN = 60

    @classmethod
    def _get_keys(cls, email):
        # We replace some chars to make safe Redis keys
        safe_email = email.replace('@', '_at_')
        return {
            'otp': f'otp:{safe_email}',
            'attempts': f'otp_attempts:{safe_email}',
            'cooldown': f'otp_cooldown:{safe_email}'
        }

    @classmethod
    def generate_otp(cls, email):
        keys = cls._get_keys(email)
        
        # Check cooldown
        if cache.get(keys['cooldown']):
            return None, "يجب الانتظار قبل طلب رمز جديد."
            
        # Check if they hit the max attempts lock. We don't lock generating entirely unless we want to, 
        # but let's reset attempts when a new OTP is explicitly requested (or keep them locked).
        # We will keep it simple: request new OTP resets attempts.
        
        otp_code = ''.join(random.choices(string.digits, k=6))
        
        # Store OTP
        cache.set(keys['otp'], otp_code, timeout=cls.OTP_EXPIRATION)
        cache.set(keys['cooldown'], '1', timeout=cls.OTP_RESEND_COOLDOWN)
        cache.set(keys['attempts'], 0, timeout=cls.OTP_EXPIRATION)
        
        return otp_code, None

    @classmethod
    def verify_otp(cls, email, code):
        keys = cls._get_keys(email)
        
        attempts = cache.get(keys['attempts'], 0)
        if attempts >= cls.MAX_OTP_ATTEMPTS:
            return False, "تم تجاوز الحد الأقصى للمحاولات. يرجى طلب رمز جديد."
            
        stored_code = cache.get(keys['otp'])
        if not stored_code:
            return False, "رمز التحقق غير صحيح أو منتهي الصلاحية."
            
        if stored_code == code:
            # Success, clear the keys
            cache.delete(keys['otp'])
            cache.delete(keys['attempts'])
            cache.delete(keys['cooldown'])
            return True, "تم التحقق بنجاح."
            
        # Failed attempt
        cache.set(keys['attempts'], attempts + 1, timeout=cls.OTP_EXPIRATION)
        return False, "رمز التحقق غير صحيح."
