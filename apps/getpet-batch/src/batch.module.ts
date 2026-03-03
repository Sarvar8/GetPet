import { Module } from '@nestjs/common';
import { BatchController } from './batch.controller';
import { BatchService } from './batch.service';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { ScheduleModule } from '@nestjs/schedule';
import { Mongoose } from 'mongoose';
import { MongooseModule } from '@nestjs/mongoose';
import PetSchema from 'apps/getpet-api/src/schemas/Pet.model';
import MemberSchema from 'apps/getpet-api/src/schemas/Member.model';

@Module({
  imports: [ConfigModule.forRoot(),
    DatabaseModule,
  ScheduleModule.forRoot(),
  MongooseModule.forFeature([{ name: 'Pet', schema: PetSchema }]),
  MongooseModule.forFeature([{ name: 'Member', schema: MemberSchema }]),
  ],
  controllers: [BatchController],
  providers: [BatchService],
})
export class BatchModule { }
