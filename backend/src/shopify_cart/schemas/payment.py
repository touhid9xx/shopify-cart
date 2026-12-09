"""Payment request/response schemas."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from shopify_cart.models.payment import PaymentStatus


class PaymentRead(BaseModel):
    """Stored payment record. Card data is never persisted or returned."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    user_id: int
    amount: Decimal
    currency: str
    status: PaymentStatus
    provider: str
    provider_reference: str | None = None
    checkout_url: str | None = None
    failure_reason: str | None = None
    paid_at: datetime | None = None
    created_at: datetime


class PaymentIntentRequest(BaseModel):
    """Payload for POST /payments/intents."""

    order_id: int = Field(gt=0)


class PaymentIntentResponse(BaseModel):
    """Payment row plus the provider's hosted-checkout URL."""

    payment: PaymentRead
    checkout_url: str


class PaymentConfirmRequest(BaseModel):
    """Card details for the dummy gateway.

    These fields are validated and then discarded - only the resulting
    payment state is stored.
    """

    card_number: str = Field(min_length=12, max_length=25)
    exp_month: int = Field(ge=1, le=12)
    exp_year: int = Field(ge=2024, le=2100)
    cvc: str = Field(min_length=3, max_length=4, pattern=r"^\d{3,4}$")
    cardholder_name: str = Field(min_length=1, max_length=120)
