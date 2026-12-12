import { Controller, Get, UseGuards } from '@nestjs/common';
import { AuthRequiredGuard } from '../auth/guards/auth-required.guard';
import { CurrentUser } from '../auth/decorator/current.decorator';
import type { AuthUser } from '../auth/interfaces/auth.user.interface';
import { MovementControlsService } from './movement-controls.service';

@Controller('users/me/movement-controls')
@UseGuards(AuthRequiredGuard)
export class MovementControlsController {
  constructor(private readonly controls: MovementControlsService) {}

  @Get()
  getOwnPermission(@CurrentUser() user: AuthUser) {
    return this.controls.getForUser(user.id);
  }
}
