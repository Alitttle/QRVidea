export type PackageServiceContextDto = {
  serviceExpiration: Date | null;
  pendingPackage: {
    startDate: string;
    endDate: string;
  } | null;
  pendingPackageEndDate: string | null;
};
