import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { GoogleOauthRedirectController } from './google-oauth.controller';
import { PassportModule } from '@nestjs/passport';
import { AliyunSmsService } from '../aliyun-sms/aliyun-sms.service';
import { UserService } from '../user/user.service';
import { User } from '../user/entity/user.entity';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import config from '../config';
import { GoogleStrategy } from './google.strategy';
import { ResourceCheckModule } from '../resource-check/resource-check.module';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { Packagetype } from '../user/entity/packagetype.entity';
import { PackagetypeService } from '../user/packagetype.service';
import { UserPackageService } from '../user/user-package.service';
import { PackageEntitlementService } from '../user/package-entitlement.service';

@Module({
  imports: [
    PassportModule,
    ResourceCheckModule,
    TypeOrmModule.forFeature(
      [CcUserChildren, AvailableTraffic, Packagetype],
      'polyv',
    ),
    TypeOrmModule.forFeature([User], 'default'),
    JwtModule.register({
      secret: config.jwtConfig.secret,
      signOptions: { expiresIn: config.jwtConfig.expireTime },
    }),
  ],
  controllers: [AuthController, GoogleOauthRedirectController],
  providers: [
    AuthService,
    AliyunSmsService,
    UserService,
    PackagetypeService,
    UserPackageService,
    PackageEntitlementService,
    // Only register a complete OAuth strategy; partial credentials would make
    // Passport fail during application startup.
    ...(config.googleConfig?.clientId &&
    config.googleConfig.clientSecret &&
    config.googleConfig.redirectUri
      ? [GoogleStrategy]
      : []),
  ],
  exports: [AuthService],
})
export class AuthModule {}
