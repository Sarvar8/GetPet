import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Member } from 'apps/getpet-api/src/libs/dto/member/member';
import { Pet } from 'apps/getpet-api/src/libs/dto/pet/pet';
import { MemberStatus, MemberType } from 'apps/getpet-api/src/libs/enums/member.enum';
import { PetStatus } from 'apps/getpet-api/src/libs/enums/pet.enum';
import { Model } from 'mongoose';

@Injectable()
export class BatchService {
  constructor(
    @InjectModel('Pet') private readonly petModel: Model<Pet>,
    @InjectModel('Member') private readonly memberModel: Model<Member>,
  ) { }

  public async batchRollback(): Promise<void> {
    await this.petModel
      .updateMany(
        {
          petStatus: PetStatus.ACTIVE,
        },
        { petRank: 0 },
      )
      .exec();

    await this.memberModel
      .updateMany(
        {
          memberStatus: MemberStatus.ACTIVE,
          memberType: MemberType.AGENT,
        },
        { memberRank: 0 },
      )
      .exec();
  }

  public async batchTopPets(): Promise<void> {
    const pets: Pet[] = await this.petModel
      .find({
        petStatus: PetStatus.ACTIVE,
        petRank: 0,
      })
      .exec();

    const promisedList = pets.map(async (ele: Pet) => {
      const { _id, petLikes, petViews } = ele;
      const rank = petLikes * 2 + petViews * 1;
      return await this.petModel.findByIdAndUpdate(_id, { petRank: rank });
    });

    await Promise.all(promisedList);
  }

  public async batchTopAgents(): Promise<void> {
    const agents: Member[] = await this.memberModel
      .find({
        memberType: MemberType.AGENT,
        memberStatus: MemberStatus.ACTIVE,
        memberRank: 0,
      })
      .exec();

    const promisedList = agents.map(async (ele: Member) => {
      const { _id, memberPets, memberLikes, memberArticles, memberViews } = ele;
      const rank =
        memberPets * 5 +
        memberArticles * 3 +
        memberLikes * 2 +
        memberViews * 1;

      return await this.memberModel.findByIdAndUpdate(_id, { memberRank: rank });
    });

    await Promise.all(promisedList);
  }

  public getHello(): string {
    return 'Welcome to Getpet BATCH Server!';
  }
}


