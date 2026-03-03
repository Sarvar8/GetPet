import { Field, Int, ObjectType } from "@nestjs/graphql";
import type { ObjectId } from "mongoose";
import { PetLocation, PetStatus, PetType } from "../../enums/pet.enum";
import { Member, TotalCounter } from "../member/member";
import { MeLiked } from "../like/like";


@ObjectType()
export class Pet {
    @Field(() => String)
    _id: ObjectId;

    @Field(() => PetType)
    petType: PetType;

    @Field(() => PetStatus)
    petStatus: PetStatus;

    @Field(() => PetLocation)
    petLocation: PetLocation;

    @Field(() => String)
    petAddress: string;

    @Field(() => String)
    petTitle: string;

    @Field(() => Number)
    petPrice: number;

    @Field(() => Number)
    petSquare: number;

    @Field(() => Int)
    petBeds: number;

    @Field(() => Int)
    petRooms: number;

    @Field(() => Int)
    petViews: number;

    @Field(() => Int)
    petLikes: number;

    @Field(() => Int)
    petComments: number;

    @Field(() => Int)
    petRank: number;

    @Field(() => [String])
    petImages: string[];

    @Field(() => String, { nullable: true })
    petDesc?: string;

    @Field(() => Boolean)
    petBarter: boolean;

    @Field(() => Boolean)
    petRent: boolean;

    @Field(() => String)
    memberId: ObjectId;

    @Field(() => Date, { nullable: true })
    soldAt?: Date;

    @Field(() => Date, { nullable: true })
    deletedAt?: Date;

    @Field(() => Date, { nullable: true })
    constructedAt?: Date;

    @Field(() => Date)
    createdAt: Date;

    @Field(() => Date)
    updatedAt: Date;

    /** from aggregation **/

    @Field(() => Member, { nullable: true })
    memberData?: Member;

    @Field(() => [MeLiked], { nullable: true })
    meLiked?: MeLiked[];
}

@ObjectType()
export class Pets {
    @Field(() => [Pet])
    list: Pet[];

    @Field(() => [TotalCounter], { nullable: true })
    metaCounter: TotalCounter[];
}
