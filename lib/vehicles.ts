export const vehicleCategories = ["Rocket", "Satellite"] as const;
export type VehicleCategory = (typeof vehicleCategories)[number];

export type Vehicle = {
  id: string;
  reference: string;
  name: string;
  category: VehicleCategory;
  createdAt: string;
  modifiedAt: string;
};
