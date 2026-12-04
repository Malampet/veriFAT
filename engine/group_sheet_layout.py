from dataclasses import dataclass


@dataclass(frozen=True)
class GroupLayout:
    members: int

    @property
    def source_row(self):
        return 68 if self.members <= 10 else 158

    @property
    def mirror_row(self):
        return 95 if self.members <= 10 else 158

    @property
    def curated_row(self):
        return max(30, 8 + 2 * self.members) + 3
