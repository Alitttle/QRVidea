import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  Get,
  Param,
  Delete,
  Query,
} from '@nestjs/common';
import { CataService } from './cata.service';
import {
  CreateCataDto,
  CreateCataResDto,
  CataItemDto,
  ChangeCataDto,
  UpdateCataDto,
  MoveCataDto,
  SettingsDto,
} from './dto/create-cata.dto';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import { RequestWithUser } from '../types/request';
import {
  ApiExtraModels,
  ApiOperation,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPortResult } from '../common/apiPortResult';
import { portResult, PortResultType } from '../common/common';
import { GetAllCataQueryDto } from './dto/create-cata.dto';

@ApiTags('视频分类')
@Controller('cata')
@ApiExtraModels(CreateCataDto, CreateCataResDto, CataItemDto)
export class CataController {
  constructor(private readonly cataService: CataService) {}

  @Post('add')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '添加视频分类' })
  @ApiPortResult(CreateCataResDto)
  async addCata(
    @Body() createCataDto: CreateCataDto,
    @Req() req: RequestWithUser,
  ) {
    const { parentid, cataname } = createCataDto;
    return await this.cataService.addCata({
      parentid,
      cataname,
      userid: req.user.userid,
    });
  }

  @Get('root')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '获取所有分类' })
  @ApiPortResult(CataItemDto)
  async getAllCata(
    @Req() req: RequestWithUser,
    @Query() query: GetAllCataQueryDto,
  ): Promise<PortResultType<CataItemDto>> {
    const showProfileFlag = query.showProfile === 'Y';
    const countVideoFlag = query.countVideo === 'Y';

    const result = await this.cataService.getAllCata({
      userid: req.user.userid,
      childUserid: req.user.childuserid,
      catatree: query.catatree || undefined,
      showProfile: showProfileFlag || undefined,
      countVideo: countVideoFlag || undefined,
      sort: query.sort || undefined,
    });
    return portResult.success('', result);
  }

  @Post('change-cata')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '批量移动视频到指定分类' })
  async moveVideosToCata(
    @Req() req: RequestWithUser,
    @Body() body: ChangeCataDto,
  ) {
    return await this.cataService.moveVideosToCata(
      req.user.userid,
      body,
      req.user.userid,
    );
  }

  @Post(':cataid/update')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '修改分类名称' })
  async updateCata(
    @Req() req: RequestWithUser,
    @Param('cataid') cataid: number,
    @Body() body: UpdateCataDto,
  ) {
    return await this.cataService.updateCata(
      req.user.userid,
      cataid,
      body.cataname,
    );
  }

  @Delete(':cataid/delete')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '删除分类及其所有子分类' })
  async deleteCata(
    @Req() req: RequestWithUser,
    @Param('cataid') cataid: string,
  ) {
    return await this.cataService.deleteCata(
      req.user.userid,
      Number(cataid),
      req.user.userid,
    );
  }

  @Post(':cataid/change')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '移动分类到另一个分类下' })
  async moveCata(
    @Req() req: RequestWithUser,
    @Param('cataid') cataid: string,
    @Body() body: MoveCataDto,
  ) {
    return await this.cataService.moveCata(
      req.user.userid,
      Number(cataid),
      body.destCataid,
    );
  }

  @Post(':cataid/settings')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '设置分类配置' })
  async settings(
    @Req() req: RequestWithUser,
    @Param('cataid') cataid: string,
    @Body() body: SettingsDto,
  ): Promise<PortResultType<boolean>> {
    return await this.cataService.settings(
      req.user.userid,
      Number(cataid),
      body.isSettings,
      body.keepSource,
    );
  }

  @Get(':cataid/profile')
  @UseGuards(ManageAuthGuard)
  @ApiSecurity('manage-token')
  @ApiOperation({ summary: '获取分类设置' })
  async getSettings(
    @Req() req: RequestWithUser,
    @Param('cataid') cataid: string,
  ) {
    return await this.cataService.getSettings(req.user.userid, Number(cataid));
  }
}
