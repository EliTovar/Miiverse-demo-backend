/* eslint-disable prettier/prettier */

import { Body, Controller, Get, Param, ParseIntPipe, Patch, Query, UseGuards } from "@nestjs/common";
import { Role } from "../../auth/constants/roles.enum";
import { Roles } from "../../auth/decorator/roles.decorator";
import { RolesGuard } from "../../auth/guards/roles.guard";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { CurrentUser } from "../../auth/decorator/current.decorator";
import type { AuthUser } from "../../auth/interfaces/auth.user.interface";
import { AdminService } from "./admin.service";
import { MovementControlsService } from '../movement-controls.service';
import { AuthRequiredGuard } from '../../auth/guards/auth-required.guard';

/**
 * Panel de administración. Todas las rutas exigen rol admin: el RolesGuard
 * responde 403 a invitados y a usuarios normales.
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
    constructor(
        private readonly adminService: AdminService,
        private readonly movementControls: MovementControlsService,
    ) {}

    @Get('movement-controls')
    getMovementControls(@CurrentUser() admin: AuthUser) {
        return this.movementControls.getAdminPolicy(admin.id);
    }

    @Patch('movement-controls')
    @UseGuards(AuthRequiredGuard)
    setGlobalMovementControls(@Body('enabled') enabled: unknown) {
        return this.movementControls.setGlobal(enabled);
    }

    @Patch('users/:id/movement-controls')
    @UseGuards(AuthRequiredGuard)
    setUserMovementControls(@Param('id', ParseIntPipe) id: number, @Body('override') override: unknown) {
        return this.movementControls.setUser(id, override);
    }

    @Get('dashboard')
    getDashboard() {
        return {
            message: 'Bienvenido admin 👑'
        };
    }

    /** Cifras generales (usuarios, posts, comentarios, últimos 7 días). */
    @Get('stats')
    getStats() {
        return this.adminService.getStats();
    }

    /** Usuarios registrados con su actividad. `q` busca en nombre o email. */
    @Get('users')
    listUsers(
        @Query('q') q?: string,
        @Query('page') page?: string,
        @Query('limit') limit?: string,
    ) {
        const pageNum = Math.max(1, Math.floor(Number(page)) || 1);
        const limitNum = Math.min(50, Math.max(1, Math.floor(Number(limit)) || 20));
        return this.adminService.listUsers(q, pageNum, limitNum);
    }

    /** Cambiar el rol de un usuario. Body: { role: 'user' | 'admin' }. */
    @Patch('users/:id/role')
    setRole(
        @Param('id', ParseIntPipe) id: number,
        @Body('role') role: unknown,
        @CurrentUser() admin: AuthUser,
    ) {
        return this.adminService.setRole(id, role, admin.id);
    }
}
