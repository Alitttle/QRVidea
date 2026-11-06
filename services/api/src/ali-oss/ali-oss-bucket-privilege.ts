/**
 * TypeScript equivalent of the `AliOssBucketPrivilege` Java enum.
 * Uses a bitmask to manage privileges.
 */
export enum AliOssBucketPrivilege {
  EXECUTE = 1 << 0, // 1
  WRITE = 1 << 1, // 2
  READ = 1 << 2, // 4
}

/**
 * A mask representing all possible privileges (EXECUTE | WRITE | READ).
 */
export const ALI_OSS_BUCKET_PRIVILEGE_ALL =
  AliOssBucketPrivilege.EXECUTE |
  AliOssBucketPrivilege.WRITE |
  AliOssBucketPrivilege.READ;

/**
 * Checks if a given privilege mask includes all standard privileges.
 * @param privilege The privilege mask to check.
 * @returns `true` if the mask has all privileges, `false` otherwise.
 */
export function hasAll(privilege: number): boolean {
  return (
    (privilege & ALI_OSS_BUCKET_PRIVILEGE_ALL) === ALI_OSS_BUCKET_PRIVILEGE_ALL
  );
}

/**
 * Checks if a given privilege mask has ONLY the specified privilege.
 * @param privilege The privilege mask to check.
 * @param singlePrivilege The single privilege to check for.
 * @returns `true` if the mask exclusively contains the single privilege.
 */
export function hasOnly(
  privilege: number,
  singlePrivilege: AliOssBucketPrivilege,
): boolean {
  return privilege === Number(singlePrivilege);
}
