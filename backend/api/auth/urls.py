from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import VerifyEmailTokenView, CustomTokenObtainPairView

urlpatterns = [
    path('token/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('verify-email', VerifyEmailTokenView.as_view(), name='verify-email'),
]
