/* eslint-disable prettier/prettier */
import { BadRequestException, Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { AuthRequiredGuard } from '../auth/guards/auth-required.guard';
import type { AuthUser } from '../auth/interfaces/auth.user.interface';
import { CurrentUser } from '../auth/decorator/current.decorator';
import { UsersService } from './users.service';
import { parseAccountMii } from './account-mii';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @UseGuards(AuthRequiredGuard)
  @Get('profile')
  getProfile(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  @UseGuards(AuthRequiredGuard)
  @Get('me/mii')
  async getMii(@CurrentUser() user: AuthUser) {
    return { mii: await this.users.getMii(user.id) };
  }

  @UseGuards(AuthRequiredGuard)
  @Put('me/mii')
  async saveMii(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const mii = parseAccountMii(body);
    if (!mii) throw new BadRequestException('La apariencia del Mii no es válida.');
    return { mii: await this.users.saveMii(user.id, mii) };
  }
}

//Si mañana quieres solo el userId: @CurrentUser('id') id: number
