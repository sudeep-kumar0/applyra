import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole } from './schemas/user.schema';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(@InjectModel(User.name) private userModel: Model<UserDocument>) {}

  async findBySupabaseId(supabaseUserId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ supabaseUserId }).exec();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase().trim() }).exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async createOrUpdateFromSupabase(supabaseUserId: string, email: string): Promise<UserDocument> {
    const normalizedEmail = email.toLowerCase().trim();
    let user = await this.userModel.findOne({
      $or: [{ supabaseUserId }, { email: normalizedEmail }],
    });

    if (!user) {
      user = new this.userModel({
        supabaseUserId,
        email: normalizedEmail,
        role: UserRole.USER, // Mandatory default: NEVER allow client to choose ADMIN
        is_admin: false, // Default is_admin to false
        lastLoginAt: new Date(),
      });
      await user.save();
      this.logger.log(`Created new standard user in MongoDB: ${normalizedEmail}`);
    } else {
      user.supabaseUserId = supabaseUserId;
      user.lastLoginAt = new Date();
      await user.save();
    }

    return user;
  }

  async setUserRole(email: string, role: UserRole, is_admin?: boolean): Promise<UserDocument | null> {
    const normalizedEmail = email.toLowerCase().trim();
    const adminFlag = is_admin !== undefined ? is_admin : role === UserRole.ADMIN;
    const user = await this.userModel.findOneAndUpdate(
      { email: normalizedEmail },
      { role, is_admin: adminFlag },
      { new: true },
    );
    return user;
  }
}
