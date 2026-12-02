"""Media REST views (SRS 9.13)."""
from rest_framework import status
from rest_framework.views import APIView

from core.permissions import IsAuthenticatedUser
from core.responses import success_response
from apps.media.serializers import MediaConfirmSerializer, MediaUploadSignatureSerializer
from apps.media.services import (
    confirm_uploaded_asset,
    create_signed_upload_config,
    delete_permitted_media,
    get_permitted_media,
)


class MediaUploadSignatureView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request):
        serializer = MediaUploadSignatureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        config = create_signed_upload_config(request.user, serializer.validated_data)
        return success_response(data=config, message="Signed upload configuration generated")


class MediaConfirmView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def post(self, request):
        serializer = MediaConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        asset = confirm_uploaded_asset(request.user, serializer.validated_data)
        return success_response(
            data=asset,
            message="Media asset confirmed and stored",
            status_code=status.HTTP_201_CREATED,
        )


class MediaDetailView(APIView):
    permission_classes = [IsAuthenticatedUser]

    def get(self, request, media_id: str):
        asset = get_permitted_media(request.user, media_id)
        return success_response(data=asset, message="Media asset retrieved")

    def delete(self, request, media_id: str):
        result = delete_permitted_media(request.user, media_id)
        return success_response(data=result, message="Media asset deleted")
