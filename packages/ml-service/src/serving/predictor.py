"""Model Predictor — loads and serves ML models for inference."""

from pathlib import Path


class ModelPredictor:
    """Loads trained models and runs inference."""

    def __init__(self, model_dir: str = "./models"):
        self.model_dir = Path(model_dir)
        self._draft_model = None
        self._loadout_model = None
        self._enemy_model = None

    def load_models(self) -> None:
        """Load all active models from disk/S3."""
        # TODO (M5): Load ONNX models from model_dir or S3
        pass

    async def predict_draft(
        self,
        map_id: int,
        mode_idx: int,
        tier_idx: int,
        allied_ids: list[int],
        enemy_ids: list[int],
        meta_features: list[float],
    ) -> list[dict]:
        """Score all candidate brawlers and return ranked recommendations."""
        # TODO (M5): Run inference through draft recommender
        return []

    async def predict_loadout(
        self,
        brawler_id: int,
        map_id: int,
        mode_idx: int,
        context: dict,
    ) -> list[dict]:
        """Score all valid loadout combinations for a brawler."""
        # TODO (M5): Run inference through loadout optimizer
        return []

    async def predict_enemy(
        self,
        map_id: int,
        mode_idx: int,
        tier_idx: int,
        enemy_ids: list[int],
    ) -> list[dict]:
        """Predict probability distribution over enemy's next pick."""
        # TODO (M7): Run inference through enemy predictor
        return []
