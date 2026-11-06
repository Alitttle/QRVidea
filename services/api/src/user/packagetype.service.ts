import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Packagetype } from './entity/packagetype.entity';

@Injectable()
export class PackagetypeService {
  constructor(
    @InjectRepository(Packagetype, 'polyv')
    private packagetypeRepository: Repository<Packagetype>,
  ) {}

  /**
   * 根据ID获取套餐类型信息
   * @param id 套餐类型ID
   * @returns 套餐类型信息或null
   */
  async getPackagetype(id: number): Promise<Packagetype | null> {
    try {
      return await this.packagetypeRepository.findOne({
        where: { id, del: 0 }, // 只查询未删除的套餐
      });
    } catch (error) {
      console.error('Error getting packagetype by ID:', error);
      return null;
    }
  }

  /**
   * 获取所有未删除的套餐类型
   * @returns 套餐类型列表
   */
  async getAllActivePackagetypes(): Promise<Packagetype[]> {
    try {
      return await this.packagetypeRepository.find({
        where: { del: 0 },
        order: { id: 'ASC' },
      });
    } catch (error) {
      console.error('Error getting all active packagetypes:', error);
      return [];
    }
  }
}
