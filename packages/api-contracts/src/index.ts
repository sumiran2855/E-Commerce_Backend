export type FrontendUserRole = 'customer' | 'seller' | 'admin';

export interface AuthUserContract {
  id: string;
  email: string;
  name: string;
  role: FrontendUserRole;
  avatarUrl?: string;
}

export interface AuthSessionContract {
  user: AuthUserContract;
  expiresAt: string;
  isAuthenticated: boolean;
}

export interface ProductSummaryContract {
  id: string;
  slug: string;
  title: string;
  priceInPaise: number;
  mrpInPaise?: number;
  currency: 'INR';
  rating: number;
  reviewCount: number;
  category: string;
  sellerName: string;
  inStock: boolean;
  thumbnailUrl?: string;
}

export interface OrderSummaryContract {
  id: string;
  orderNumber: string;
  status: string;
  totalInPaise: number;
  currency: 'INR';
  createdAt: string;
}
