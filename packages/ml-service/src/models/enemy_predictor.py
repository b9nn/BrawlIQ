"""Enemy Pick Predictor Model.

Given map, mode, rank tier, and the enemy's current picks, predicts the
probability distribution over what brawler they will pick next.

Uses a Transformer-style architecture to model the sequence of picks
conditioned on game context.
"""

import torch
import torch.nn as nn


class EnemyPredictor(nn.Module):
    """Predicts enemy's next brawler pick."""

    def __init__(
        self,
        num_brawlers: int = 80,
        num_maps: int = 200,
        brawler_dim: int = 64,
        map_dim: int = 32,
        num_modes: int = 8,
        tier_dim: int = 8,
        num_heads: int = 4,
        num_layers: int = 2,
    ):
        super().__init__()
        self.num_brawlers = num_brawlers
        self.brawler_embedding = nn.Embedding(num_brawlers, brawler_dim, padding_idx=0)
        self.map_embedding = nn.Embedding(num_maps, map_dim, padding_idx=0)
        self.tier_embedding = nn.Embedding(16, tier_dim, padding_idx=0)
        self.position_embedding = nn.Embedding(3, brawler_dim)

        # Project context to brawler_dim for transformer input
        self.context_proj = nn.Linear(map_dim + num_modes + tier_dim, brawler_dim)

        encoder_layer = nn.TransformerEncoderLayer(
            d_model=brawler_dim,
            nhead=num_heads,
            dim_feedforward=brawler_dim * 4,
            dropout=0.1,
            batch_first=True,
        )
        self.transformer = nn.TransformerEncoder(encoder_layer, num_layers=num_layers)

        # Output projection to brawler vocabulary
        self.output_proj = nn.Linear(brawler_dim, num_brawlers)

    def forward(
        self,
        enemy_pick_ids: torch.Tensor,
        enemy_mask: torch.Tensor,
        map_ids: torch.Tensor,
        mode_onehot: torch.Tensor,
        tier_ids: torch.Tensor,
    ) -> torch.Tensor:
        batch_size = enemy_pick_ids.size(0)
        seq_len = enemy_pick_ids.size(1)

        # Embed picks with position
        pick_embeds = self.brawler_embedding(enemy_pick_ids)
        positions = torch.arange(seq_len, device=enemy_pick_ids.device).unsqueeze(0).expand(batch_size, -1)
        pick_embeds = pick_embeds + self.position_embedding(positions)

        # Embed context and prepend as first token
        map_embed = self.map_embedding(map_ids)
        tier_embed = self.tier_embedding(tier_ids)
        context = torch.cat([map_embed, mode_onehot, tier_embed], dim=-1)
        context_token = self.context_proj(context).unsqueeze(1)

        # Combine: [context, pick1, pick2, ...]
        sequence = torch.cat([context_token, pick_embeds], dim=1)
        context_mask = torch.ones(batch_size, 1, device=enemy_mask.device)
        full_mask = torch.cat([context_mask, enemy_mask], dim=1)

        src_key_padding_mask = ~full_mask.bool()
        encoded = self.transformer(sequence, src_key_padding_mask=src_key_padding_mask)

        # Use last valid position for prediction
        pooled = encoded[:, 0]  # Use context token output
        logits = self.output_proj(pooled)

        return logits  # (batch, num_brawlers) — apply softmax externally
