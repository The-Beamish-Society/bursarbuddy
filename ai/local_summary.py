"""Deterministic summary of the synthetic account workspace, with no model calls."""


def dollars(cents):
    return f"${cents // 100:,}.{cents % 100:02}"


def summarize_locally(own, shared):
    own_total = sum(cents for _, cents in own)
    shared_total = sum(cents for _, cents in shared)
    own_label = "expense" if len(own) == 1 else "expenses"
    group_label = "expense" if len(shared) == 1 else "expenses"
    return (
        f"Across all dates, you logged {len(own)} {own_label} totaling {dollars(own_total)}. "
        f"Roommates logged {len(shared)} other group {group_label} totaling {dollars(shared_total)}."
    )
