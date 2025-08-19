import express, { Request, Response } from 'express';
import Hotel from '../models/hotel';
import { HotelSearchResponse } from '../shared/types';
import { param, validationResult } from 'express-validator';

const router = express.Router();

router.get("/search", async (req: Request, res: Response) => {
    try {
        const query = constructSearchQuery(req.query);

        let sortOptions = {};
        let priceFilter = {}; // Điều kiện lọc theo giá

        // Kiểm tra sortOption và cập nhật các lựa chọn sắp xếp
        switch (req.query.sortOption) {
            case "starRating":
                sortOptions = { starRating: -1 };
                break;
            case "pricePerNightAsc":
                sortOptions = { pricePerNight: 1 };
                break;
            case "pricePerNightDesc":
                sortOptions = { pricePerNight: -1 };
                break;
            case "under-1m":
                // Lọc các khách sạn có giá dưới 1 triệu
                priceFilter = { pricePerNight: { $lt: 1000000 } };
                break;
            case "above-1m":
                // Lọc các khách sạn có giá trên 1 triệu
                priceFilter = { pricePerNight: { $gte: 1000000 } };
                break;
        }

        // Kết hợp priceFilter vào trong query để đảm bảo điều kiện giá được áp dụng
        const finalQuery = { ...query, ...priceFilter };

        const pageSize = 5; // số item trong 1 page
        const pageNumber = parseInt(req.query.page ? req.query.page.toString() : "1");
        const skip = (pageNumber - 1) * pageSize;

        // Tìm khách sạn theo query và sắp xếp
        const hotels = await Hotel.find(finalQuery).sort(sortOptions).skip(skip).limit(pageSize);

        const total = await Hotel.countDocuments(finalQuery);

        const response: HotelSearchResponse = {
            data: hotels,
            pagination: {
                total,
                page: pageNumber,
                pages: Math.ceil(total / pageSize),
            }
        };

        res.json(response);
    } catch (err) {
        res.status(500).json({
            message: "Something went wrong"
        });
    }
});

const constructSearchQuery = (queryParams: any) => {
    let constructedQuery: any = {};

    // Lọc theo đích đến (city hoặc country)
    if (queryParams.destination) {
        constructedQuery.$or = [
            { city: new RegExp(queryParams.destination, "i") },
            { country: new RegExp(queryParams.destination, "i") },
        ];
    }

    // Lọc theo số người lớn và trẻ em
    if (queryParams.adultCount) {
        constructedQuery.adultCount = {
            $gte: parseInt(queryParams.adultCount),
        };
    }

    if (queryParams.childCount) {
        constructedQuery.childCount = {
            $gte: parseInt(queryParams.childCount),
        };
    }

    // Lọc theo các tiện nghi
    if (queryParams.facilities) {
        constructedQuery.facilities = {
            $all: Array.isArray(queryParams.facilities) ? queryParams.facilities : [queryParams.facilities],
        };
    }

    // Lọc theo loại phòng
    if (queryParams.types) {
        constructedQuery.type = {
            $in: Array.isArray(queryParams.types) ? queryParams.types : [queryParams.types],
        };
    }

    // Lọc theo số sao
    if (queryParams.stars) {
        const starRatings = Array.isArray(queryParams.stars)
            ? queryParams.stars.map((star: string) => parseInt(star))
            : parseInt(queryParams.stars);

        constructedQuery.starRating = {
            $in: starRatings,
        };
    }

    // Lọc theo mức giá tối đa
    if (queryParams.maxPrice) {
        constructedQuery.pricePerNight = {
            $lte: parseInt(queryParams.maxPrice),
        };
    }

    // Lọc theo điều kiện giá dưới 1 triệu hoặc trên 1 triệu
    if (queryParams.priceFilter) {
        switch (queryParams.priceFilter) {
            case "under1m":
                constructedQuery.pricePerNight = { $lt: 1000000 };
                break;
            case "above1m":
                constructedQuery.pricePerNight = { $gte: 1000000 };
                break;
        }
    }

    return constructedQuery;
};

export default router;
