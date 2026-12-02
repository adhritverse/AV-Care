"""Media asset PyMongo repository."""
from database.base_repository import BaseRepository


class MediaAssetRepository(BaseRepository):
    collection_name = "media_assets"

    def find_by_public_id(self, public_id: str):
        return self.find_one({"public_id": public_id})
