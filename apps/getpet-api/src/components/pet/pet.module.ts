import { Module } from '@nestjs/common';
import { PetResolver } from './pet.resolver';
import { PetService } from './pet.service';
import { MongooseModule } from '@nestjs/mongoose';
import PetSchema from '../../schemas/Pet.model';
import { AuthModule } from '../auth/auth.module';
import { ViewModule } from '../view/view.module';
import { MemberModule } from '../member/member.module';
import { LikeService } from '../like/like.service';
import { LikeModule } from '../like/like.module';

@Module({
  imports: [
    MongooseModule.forFeature([{
      name: "Pet",
      schema: PetSchema
    },
    ]),
    AuthModule,
    ViewModule,
    MemberModule,
    LikeModule,
  ],
  providers: [PetResolver, PetService],
  exports: [PetService],
})
export class PetModule { }
