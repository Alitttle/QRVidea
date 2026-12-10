import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Like, Repository } from 'typeorm';
import { UserStatus } from '../../common/enums/user-status.enum';
import { UserContent } from '../../content/content.entity';
import { User } from '../../user/entity/user.entity';
import { SuperContentReviewQuery } from './super-content-review.query';

@Injectable()
export class SuperContentReviewService {
  constructor(
    @InjectRepository(UserContent)
    private readonly content: Repository<UserContent>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async list({ page, pageSize, type, keyword }: SuperContentReviewQuery) {
    const term = keyword?.trim();
    const filters = { status: 'active' as const, ...(type ? { type } : {}) };
    const [rows, total] = await this.content.findAndCount({
      where: term
        ? [
            {
              ...filters,
              name: Like('%' + term.replace(/[\\%_]/g, '\\$&') + '%'),
            },
            { ...filters, id: term },
            { ...filters, userid: term },
            { ...filters, accountId: term },
          ]
        : filters,
      select: {
        id: true,
        type: true,
        name: true,
        accountId: true,
        size: true,
        url: true,
        createdAt: true,
      },
      order: { createdAt: 'DESC', id: 'DESC' },
      take: pageSize,
      skip: (page - 1) * pageSize,
    });
    const accountIds = [...new Set(rows.map((row) => row.accountId))];
    const accounts = accountIds.length
      ? await this.users.find({
          where: { userId: In(accountIds) },
          select: { userId: true, name: true, company: true, status: true },
        })
      : [];
    const accountsById = new Map(
      accounts.map((account) => [account.userId, account]),
    );

    return {
      page,
      pageSize,
      total,
      list: rows.map(({ id, type, name, accountId, size, url, createdAt }) => {
        const account = accountsById.get(accountId);
        return {
          id,
          type,
          name,
          accountId,
          accountName: account?.name || account?.company || '',
          accountType: account
            ? account.status === UserStatus.TRIAL
              ? 'trial'
              : 'registered'
            : null,
          size: Number(size),
          url: type === 'link' ? url : null,
          createdAt: Number(createdAt),
        };
      }),
    };
  }
}
