import { registerEnumType } from '@nestjs/graphql';

export enum PetType {
	APARTMENT = 'APARTMENT',
	VILLA = 'VILLA',
	HOUSE = 'HOUSE',
}
registerEnumType(PetType, {
	name: 'PetType',
});

export enum PetStatus {
	ACTIVE = 'ACTIVE',
	SOLD = 'SOLD',
	DELETE = 'DELETE',
}
registerEnumType(PetStatus, {
	name: 'PetStatus',
});

export enum PetLocation {
	SEOUL = 'SEOUL',
	BUSAN = 'BUSAN',
	INCHEON = 'INCHEON',
	DAEGU = 'DAEGU',
	GYEONGJU = 'GYEONGJU',
	GWANGJU = 'GWANGJU',
	CHONJU = 'CHONJU',
	DAEJON = 'DAEJON',
	JEJU = 'JEJU',
	ULSAN = 'ULSAN',
}
registerEnumType(PetLocation, {
	name: 'PetLocation',
});
