import enum


class ProductType(str, enum.Enum):
    SINGLE = "single"
    COMBO = "combo"


class PackSize(str, enum.Enum):
    G100 = "100g"
    G250 = "250g"
    G500 = "500g"
    KG1 = "1kg"


class OrderStatus(str, enum.Enum):
    NEW = "new"
    CONFIRMED = "confirmed"
    PACKED = "packed"
    OUT_FOR_DELIVERY = "out_for_delivery"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"
