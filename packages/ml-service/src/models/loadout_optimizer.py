"""Loadout Optimizer Model.

Given a brawler + map + mode + team context, scores each valid loadout
combination (star power x gadget x gear1 x gear2) by predicted win rate.
"""

import torch
import torch.nn as nn


class LoadoutOptimizer(nn.Module):
    """Scores loadout combinations for a given brawler in context."""

    def __init__(
        self,
        num_star_powers: int = 200,
        num_gadgets: int = 200,
        num_gears: int = 20,
        brawler_dim: int = 64,
        map_dim: int = 32,
        num_modes: int = 8,
        loadout_dim: int = 16,
    ):
        super().__init__()
        self.sp_embedding = nn.Embedding(num_star_powers, loadout_dim, padding_idx=0)
        self.gadget_embedding = nn.Embedding(num_gadgets, loadout_dim, padding_idx=0)
        self.gear_embedding = nn.Embedding(num_gears, loadout_dim, padding_idx=0)

        # Context input: brawler(64) + map(32) + mode(8) + team(64) + enemy(64) + loadout(64)
        input_dim = brawler_dim + map_dim + num_modes + brawler_dim * 2 + loadout_dim * 4
        self.mlp = nn.Sequential(
            nn.Linear(input_dim, 128),
            nn.ReLU(),
            nn.Linear(128, 64),
            nn.ReLU(),
            nn.Linear(64, 1),
            nn.Sigmoid(),
        )

    def forward(
        self,
        brawler_embed: torch.Tensor,
        map_embed: torch.Tensor,
        mode_onehot: torch.Tensor,
        team_embed: torch.Tensor,
        enemy_embed: torch.Tensor,
        sp_ids: torch.Tensor,
        gadget_ids: torch.Tensor,
        gear1_ids: torch.Tensor,
        gear2_ids: torch.Tensor,
    ) -> torch.Tensor:
        sp_embed = self.sp_embedding(sp_ids)
        gadget_embed = self.gadget_embedding(gadget_ids)
        gear1_embed = self.gear_embedding(gear1_ids)
        gear2_embed = self.gear_embedding(gear2_ids)

        features = torch.cat(
            [brawler_embed, map_embed, mode_onehot, team_embed, enemy_embed,
             sp_embed, gadget_embed, gear1_embed, gear2_embed],
            dim=-1,
        )
        return self.mlp(features).squeeze(-1)
