from django.core.mail.backends.smtp import EmailBackend as SMTPBackend


class DynamicSMTPBackend(SMTPBackend):
    """SMTP backend that reads config from the SMTPConfig DB model at runtime."""

    def __init__(self, *args, **kwargs):
        try:
            from students.models import SMTPConfig
            config = SMTPConfig.get_active()
            if config:
                kwargs.setdefault('host', config.host)
                kwargs.setdefault('port', config.port)
                kwargs.setdefault('username', config.username)
                kwargs.setdefault('password', config.password)
                kwargs.setdefault('use_tls', config.use_tls)
        except Exception:
            pass
        super().__init__(*args, **kwargs)
