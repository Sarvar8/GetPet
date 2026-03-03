import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Pets, Pet } from '../../libs/dto/pet/pet';
import { Direction, Message } from '../../libs/enums/common.enum';
import { AgentPetsInquiry, AllPetsInquiry, OrdinaryInquiry, PetsInquiry, PetInput } from '../../libs/dto/pet/pet.input';
import { MemberService } from '../member/member.service';
import { PetStatus } from '../../libs/enums/pet.enum';
import { ViewGroup } from '../../libs/enums/view.enum';
import { StatisticModifier, T } from '../../libs/types/common';
import { ViewService } from '../view/view.service';
import { PetUpdate } from '../../libs/dto/pet/pet.update';
import moment from 'moment';
import { lookupAuthMemberLiked, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import type { ObjectId } from 'mongoose';
import { LikeService } from '../like/like.service';
import { LikeInput } from '../../libs/dto/like/like.input';
import { LikeGroup } from '../../libs/enums/like.enum';

@Injectable()
export class PetService {

    constructor(
        @InjectModel('Pet') private readonly petModel: Model<Pet>,
        private memberService: MemberService,
        private viewService: ViewService,
        private likeService: LikeService
    ) { }

    public async createPet(input: PetInput): Promise<Pet> {
        try {
            const result = await this.petModel.create(input);
            // increase memberPets
            await this.memberService.memberStatsEditor({
                _id: result.memberId,
                targetKey: 'memberPets',
                modifier: 1,
            });
            return result;
        } catch (err) {
            console.log("Error, Service.model:", err.message);
            throw new BadRequestException(Message.CREATE_FAILED);
        }
    }

    public async getPet(memberId: ObjectId, petId: ObjectId): Promise<Pet> {
        const search: T = {
            _id: petId,
            petStatus: PetStatus.ACTIVE,
        };

        const targetPet: Pet = await this.petModel.findOne(search).lean().exec();
        if (!targetPet) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        if (memberId) {
            const viewInput = { memberId: memberId, viewRefId: petId, viewGroup: ViewGroup.PET };
            const newView = await this.viewService.recordView(viewInput);
            if (newView) {
                await this.petStatsEditor({ _id: petId, targetKey: 'petViews', modifier: 1 });
                targetPet.petViews++;
            }

            // meLiked
            const likeInput = { memberId: memberId, likeRefId: petId, likeGroup: LikeGroup.PET };
            targetPet.meLiked = await this.likeService.checkLikeExistence(likeInput);
        }

        targetPet.memberData = await this.memberService.getMember(null, targetPet.memberId);
        return targetPet;
    }


    public async updatePet(memberId: ObjectId, input: PetUpdate): Promise<Pet> {
        let { petStatus, soldAt, deletedAt } = input;
        const search: T = {
            _id: input._id,
            memberId: memberId,
            petStatus: PetStatus.ACTIVE,
        };

        if (petStatus === PetStatus.SOLD) soldAt = moment().toDate();
        else if (petStatus === PetStatus.DELETE) deletedAt = moment().toDate();

        const result = await this.petModel
            .findOneAndUpdate(search, input, {
                new: true,
            })
            .exec();
        if (!result) throw new InternalServerErrorException(Message.UPDATE_FAILED);

        if (soldAt || deletedAt) {
            await this.memberService.memberStatsEditor({
                _id: memberId,
                targetKey: 'memberPets',
                modifier: -1,
            });
        }

        return result;
    }

    public async getPets(memberId: ObjectId, input: PetsInquiry): Promise<Pets> {
        const match: T = { petStatus: PetStatus.ACTIVE };
        const sort: T = { [input?.sort ?? 'createdAt']: input?.direction ?? Direction.DESC };

        this.shapeMatchQuery(match, input);
        console.log('match:', match);

        const result = await this.petModel
            .aggregate([
                { $match: match },
                { $sort: sort },
                {
                    $facet: {
                        list: [
                            { $skip: (input.page - 1) * input.limit },
                            { $limit: input.limit },
                            // meLiked
                            lookupAuthMemberLiked(memberId),
                            lookupMember,
                            { $unwind: '$memberData' },
                        ],
                        metaCounter: [{ $count: 'total' }],
                    },
                },
            ])
            .exec();
        if (!result.length) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        return result[0];
    }

    private shapeMatchQuery(match: T, input: PetsInquiry): void {
        const {
            memberId,
            locationList,
            roomsList,
            bedsList,
            typeList,
            periodsRange,
            pricesRange,
            squaresRange,
            options,
            text,
        } = input.search;

        if (memberId) match.memberId = shapeIntoMongoObjectId(memberId);
        if (locationList && locationList.length) match.petLocation = { $in: locationList };
        if (roomsList && roomsList.length) match.petRooms = { $in: roomsList };
        if (bedsList && bedsList.length) match.petBeds = { $in: bedsList };
        if (typeList && typeList.length) match.petType = { $in: typeList };

        if (pricesRange) match.petPrice = { $gte: pricesRange.start, $lte: pricesRange.end };
        if (periodsRange) match.createdAt = { $gte: periodsRange.start, $lte: periodsRange.end };
        if (squaresRange) match.petSquare = { $gte: squaresRange.start, $lte: squaresRange.end };

        if (text) match.petTitle = { $regex: new RegExp(text, 'i') };

        if (options) {
            match['$or'] = options.map((ele) => {
                return { [ele]: true };
            });
        }
    }


    public async getFavorites(memberId: ObjectId, input: OrdinaryInquiry): Promise<Pets> {
        return await this.likeService.getFavoritePets(memberId, input);
    }


    public async getVisited(memberId: ObjectId, input: OrdinaryInquiry): Promise<Pets> {
        return await this.viewService.getVisitedPets(memberId, input);
    }


    public async getAgentPets(
        memberId: ObjectId,
        input: AgentPetsInquiry,
    ): Promise<Pets> {
        const { petStatus } = input.search;
        if (petStatus === PetStatus.DELETE)
            throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);

        const match: T = {
            memberId: memberId,
            petStatus: petStatus ?? { $ne: PetStatus.DELETE },
        };

        const sort: T = {
            [input?.sort ?? 'createdAt']: input?.direction ?? Direction.DESC,
        };

        const result = await this.petModel
            .aggregate([
                { $match: match },
                { $sort: sort },
                {
                    $facet: {
                        list: [
                            { $skip: (input.page - 1) * input.limit },
                            { $limit: input.limit },
                            lookupMember,
                            { $unwind: '$memberData' },
                        ],
                        metaCounter: [{ $count: 'total' }],
                    },
                },
            ])
            .exec();
        if (!result.length)
            throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        return result[0];
    }


    public async likeTargetPet(memberId: ObjectId, likeRefId: ObjectId): Promise<Pet> {
        const target: Pet = await this.petModel.findOne({ _id: likeRefId, petStatus: PetStatus.ACTIVE }).exec();
        if (!target) throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        const input: LikeInput = {
            memberId: memberId,
            likeRefId: likeRefId,
            likeGroup: LikeGroup.PET,
        };

        const modifier: number = await this.likeService.toggleLike(input);
        const result = await this.petStatsEditor({ _id: likeRefId, targetKey: 'petLikes', modifier: modifier });

        if (!result) throw new InternalServerErrorException(Message.SOMETHING_WENT_WRONG);
        return result;
    }


    public async getAllPetsByAdmin(
        input: AllPetsInquiry,
    ): Promise<Pets> {
        const { petStatus, petLocationList } = input.search;
        const match: T = {};
        const sort: T = {
            [input?.sort ?? 'createdAt']: input?.direction ?? Direction.DESC,
        };

        if (petStatus) match.petStatus = petStatus;
        if (petLocationList)
            match.petLocation = { $in: petLocationList };

        const result = await this.petModel
            .aggregate([
                { $match: match },
                { $sort: sort },
                {
                    $facet: {
                        list: [
                            { $skip: (input.page - 1) * input.limit },
                            { $limit: input.limit },
                            lookupMember,
                            { $unwind: '$memberData' },
                        ],
                        metaCounter: [{ $count: 'total' }],
                    },
                },
            ])
            .exec();
        if (!result.length)
            throw new InternalServerErrorException(Message.NO_DATA_FOUND);

        return result[0];
    }


    public async updatePetByAdmin(input: PetUpdate): Promise<Pet> {
        let { petStatus, soldAt, deletedAt } = input;
        const search: T = {
            _id: input._id,
            petStatus: PetStatus.ACTIVE,
        };

        if (petStatus === PetStatus.SOLD) soldAt = moment().toDate();
        else if (petStatus === PetStatus.DELETE) deletedAt = moment().toDate();

        const result = await this.petModel
            .findOneAndUpdate(search, input, {
                new: true,
            })
            .exec();
        if (!result) throw new InternalServerErrorException(Message.UPDATE_FAILED);

        if (soldAt || deletedAt) {
            await this.memberService.memberStatsEditor({
                _id: result.memberId,
                targetKey: 'memberPets',
                modifier: -1,
            });
        }

        return result;
    }

    public async removePetByAdmin(petId: ObjectId): Promise<Pet> {
        const search: T = { _id: petId, petStatus: PetStatus.DELETE };
        const result = await this.petModel.findOneAndDelete(search).exec();
        if (!result) throw new InternalServerErrorException(Message.REMOVE_FAILED);

        return result;
    }


    public async petStatsEditor(input: StatisticModifier): Promise<Pet> {
        const { _id, targetKey, modifier } = input;
        return await this.petModel
            .findByIdAndUpdate(
                _id,
                { $inc: { [targetKey]: modifier } },
                {
                    new: true,
                },
            )
            .exec();
    }
}
