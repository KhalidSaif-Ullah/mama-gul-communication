
export type UserRole = 'customer' | 'admin';

export type CustomerStatus = 'pending' | 'approved' | 'rejected';

export type CustomerTier =
  | 'retailer'
  | 'small_dealer'
  | 'wholesaler';

export interface UserProfile {
  uid: string;
  phoneNumber: string;
  shopName: string;
  city: string;
  role: UserRole;
  status: CustomerStatus;
  tier?: CustomerTier;
  createdAt: string;
}
