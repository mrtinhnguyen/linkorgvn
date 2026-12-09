import { API_ROUTES } from "@/api";

import baseApi from "./base";
import type { ApiDataResponse } from "./types";

export type AbuseReportCategory =
	"phishing" | "malware" | "scam" | "illegal" | "spam" | "other";

export type AbuseReportStatus = "open" | "resolved" | "dismissed";

export interface AbuseReportLink {
	id: string;
	shortCode: string;
	destinationUrl: string;
	status: string;
	ownerUsername: string;
}

export interface AbuseReport {
	id: string;
	createdAt: string;
	status: AbuseReportStatus;
	category: AbuseReportCategory;
	details: string;
	reporterEmail: string;
	ip: string;
	shortCode: string;
	destinationUrl: string;
	linkId: string;
	resolution: string;
	resolvedAt: string | null;
	resolvedBy: string;
	link: AbuseReportLink | null;
}

export interface AbuseReportList {
	items: AbuseReport[];
	meta: {
		page: number;
		limit: number;
		totalItems: number;
		totalPages: number;
		openCount: number;
	};
}

export interface SubmitAbuseReportPayload {
	url: string;
	category: AbuseReportCategory;
	details?: string;
	email?: string;
	website?: string;
	captchaToken?: string;
}

const REPORT_TAGS = ["Reports"] as const;

export const reportsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		submitAbuseReport: builder.mutation<
			ApiDataResponse<{ id: string; received: boolean }>,
			SubmitAbuseReportPayload
		>({
			query: (body) => ({
				url: API_ROUTES.reports.index,
				method: "POST",
				body,
			}),
		}),
		getAbuseReports: builder.query<
			AbuseReportList,
			{ status: AbuseReportStatus | "all"; page?: number }
		>({
			query: ({ status, page = 1 }) => ({
				url: API_ROUTES.reports.index,
				method: "GET",
				params: { status, page },
			}),
			transformResponse: (response: ApiDataResponse<AbuseReportList>) =>
				response.data ?? {
					items: [],
					meta: {
						page: 1,
						limit: 25,
						totalItems: 0,
						totalPages: 1,
						openCount: 0,
					},
				},
			providesTags: REPORT_TAGS,
		}),
		resolveAbuseReport: builder.mutation<
			ApiDataResponse<AbuseReport>,
			{ id: string; action: "disable" | "dismiss" }
		>({
			query: ({ id, action }) => ({
				url: API_ROUTES.reports.resolve(id),
				method: "POST",
				body: { action },
			}),
			invalidatesTags: (_result, error) =>
				error ? [] : [...REPORT_TAGS, "Urls"],
		}),
	}),
});

export const {
	useSubmitAbuseReportMutation,
	useGetAbuseReportsQuery,
	useResolveAbuseReportMutation,
} = reportsApi;
