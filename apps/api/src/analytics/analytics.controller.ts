import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { SupabaseAuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
@UseGuards(SupabaseAuthGuard)
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get()
  overview(
    @CurrentUser() user: AuthUser,
    @Query('to') to?: string,
    @Query('months') months?: string,
  ) {
    return this.analytics.overview(user.id, to, months);
  }

  @Get('budget')
  budget(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.analytics.budget(user.id, month);
  }

  @Get('subscriptions')
  subscriptions(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.analytics.subscriptions(user.id, month);
  }

  @Get('cards')
  cards(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.analytics.cards(user.id, month);
  }

  @Get('spending')
  spending(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.analytics.spending(user.id, month);
  }

  @Get('health')
  health(@CurrentUser() user: AuthUser, @Query('month') month?: string) {
    return this.analytics.health(user.id, month);
  }
}
