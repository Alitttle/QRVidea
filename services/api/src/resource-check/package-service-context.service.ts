import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { UserService } from '../user/user.service';
import { UserResourceAvailableService } from './user-resource-available-service';
import { PackageServiceContextDto } from './package-service-context.dto';

@Injectable()
export class PackageServiceContextService {
  constructor(
    private readonly userResourceAvailableService: UserResourceAvailableService,
    private readonly userService: UserService,
  ) {}

  async getPackageServiceContext(
    userId: string,
    _email?: string,
  ): Promise<PackageServiceContextDto> {
    const user = await this.userService.getUserById(userId);
    if (!user) {
      throw new HttpException('User not found', HttpStatus.NOT_FOUND);
    }

    const spaceItemState =
      await this.userResourceAvailableService.getSpaceItemStateByUserId(userId);

    return {
      serviceExpiration: spaceItemState.getPackageExpireDate() ?? null,
      pendingPackage: null,
      pendingPackageEndDate: null,
    };
  }
}
