export interface DomainEventEnvelope<TType extends string = string, TPayload = unknown> {
  eventId: string;
  eventType: TType;
  eventVersion: string;
  occurredAt: string;
  producer: string;
  correlationId: string;
  payload: TPayload;
}

export interface UserRegisteredPayload {
  userId: string;
  email: string;
  role: 'CUSTOMER' | 'SELLER' | 'ADMIN' | 'SUPER_ADMIN';
}

export interface UserVerifiedPayload {
  userId: string;
  channel: 'email' | 'phone';
}

export interface SellerRegisteredPayload {
  sellerId: string;
  userId: string;
  businessName: string;
}

export interface SellerApprovedPayload {
  sellerId: string;
  approvedBy: string;
}

export interface ProductEventPayload {
  productId: string;
  sellerId: string;
  title: string;
  status: string;
}

export interface InventoryEventPayload {
  sku: string;
  sellerId: string;
  quantity: number;
  reservationId?: string;
}

export interface OrderEventPayload {
  orderId: string;
  orderNumber: string;
  userId: string;
  totalInPaise: number;
}

export interface PaymentEventPayload {
  paymentId: string;
  orderId: string;
  amountInPaise: number;
  method: 'DIGITAL' | 'COD';
  status: string;
}

export interface ShipmentEventPayload {
  shipmentId: string;
  orderId: string;
  trackingNumber: string;
  status: string;
}

export interface DomainEventMap {
  'user.registered': UserRegisteredPayload;
  'user.verified': UserVerifiedPayload;
  'seller.registered': SellerRegisteredPayload;
  'seller.approved': SellerApprovedPayload;
  'product.created': ProductEventPayload;
  'product.updated': ProductEventPayload;
  'product.approved': ProductEventPayload;
  'inventory.updated': InventoryEventPayload;
  'inventory.reserved': InventoryEventPayload;
  'inventory.released': InventoryEventPayload;
  'order.created': OrderEventPayload;
  'order.confirmed': OrderEventPayload;
  'order.delivered': OrderEventPayload;
  'payment.initiated': PaymentEventPayload;
  'payment.succeeded': PaymentEventPayload;
  'payment.failed': PaymentEventPayload;
  'refund.initiated': PaymentEventPayload;
  'shipment.created': ShipmentEventPayload;
  'shipment.updated': ShipmentEventPayload;
}

export type DomainEventType = keyof DomainEventMap;

export function createDomainEvent<K extends DomainEventType>(
  eventType: K,
  producer: string,
  correlationId: string,
  payload: DomainEventMap[K],
  eventVersion = '1.0',
): DomainEventEnvelope<K, DomainEventMap[K]> {
  return {
    eventId: crypto.randomUUID(),
    eventType,
    eventVersion,
    occurredAt: new Date().toISOString(),
    producer,
    correlationId,
    payload,
  };
}
