import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { DatabaseModule } from '../database/database.module';
import { MovementControlsService } from './movement-controls.service';
import { MovementControlsController } from './movement-controls.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [UsersController, MovementControlsController],
  providers: [UsersService, MovementControlsService],
  exports: [UsersService, MovementControlsService],
})
export class UsersModule {}
