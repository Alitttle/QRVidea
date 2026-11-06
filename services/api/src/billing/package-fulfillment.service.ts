import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../user/entity/user.entity';
import { PackagetypeService } from '../user/packagetype.service';
import { UserPackageService } from '../user/user-package.service';

@Injectable()
export class PackageFulfillmentService {
  constructor(
    @InjectRepository(User, 'default')
    private readonly userRepository: Repository<User>,
    private readonly packagetypeService: PackagetypeService,
    private readonly userPackageService: UserPackageService,
  ) {}

  async applyPackagePurchase(options: {
    userId: string;
    packagetypeId: number;
    amountCny: number;
  }): Promise<void> {
    const { userId, packagetypeId, amountCny } = options;
    const user = await this.userRepository.findOne({
      where: { userId },
      select: ['userId'],
    });
    if (!user) {
      throw new NotFoundException(`User not found: ${userId}`);
    }

    const packagetype =
      await this.packagetypeService.getPackagetype(packagetypeId);
    if (!packagetype) {
      throw new Error(`Packagetype not found: ${packagetypeId}`);
    }

    await this.userPackageService.applyPackagetypeToUser({
      userId: user.userId,
      packagetype,
      amountCny,
      extendFromExistingExpiry: true,
    });
  }
}
