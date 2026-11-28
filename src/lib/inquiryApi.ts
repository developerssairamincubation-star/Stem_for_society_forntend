import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { AxiosError } from "axios";
import { api } from "./api";
import { GenericError } from "./types";
import {
  Inquiry,
  InquiryActivity,
  InquiryListFilters,
  InquiryListResponse,
  InquiryOwner,
  InquirySummary,
  InquiryUpdateBody,
  InquiryWithActivity,
} from "../types/inquiry";

/**
 * Admin inquiry API. Every key starts with INQUIRY_KEY so one invalidation
 * after a save refreshes the list, summary, schedule and detail together.
 */
export const INQUIRY_KEY = ["admin", "inquiries"] as const;

const admin = () => api("adminAuth");

/** Drops empty filters so the query string only carries what was chosen. */
export function inquiryListParams(
  filters: InquiryListFilters,
): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;
    params[key] = String(value);
  }
  return params;
}

export function useInquiries(filters: InquiryListFilters) {
  return useQuery<InquiryListResponse, AxiosError<GenericError>>({
    queryKey: [...INQUIRY_KEY, "list", filters],
    queryFn: async () =>
      (
        await admin().get<InquiryListResponse>("/admin/inquiries", {
          params: inquiryListParams(filters),
        })
      ).data,
    placeholderData: keepPreviousData,
  });
}

export function useInquirySummary() {
  return useQuery<InquirySummary, AxiosError<GenericError>>({
    queryKey: [...INQUIRY_KEY, "summary"],
    queryFn: async () =>
      (await admin().get<InquirySummary>("/admin/inquiries/summary")).data,
  });
}

export function useInquirySchedule(range: { from?: string; to?: string }) {
  return useQuery<{ data: Inquiry[] }, AxiosError<GenericError>>({
    queryKey: [...INQUIRY_KEY, "schedule", range],
    queryFn: async () =>
      (
        await admin().get<{ data: Inquiry[] }>("/admin/inquiries/schedule", {
          params: inquiryListParams(range as InquiryListFilters),
        })
      ).data,
  });
}

export function useInquiryOwners() {
  return useQuery<{ data: InquiryOwner[] }, AxiosError<GenericError>>({
    queryKey: [...INQUIRY_KEY, "owners"],
    queryFn: async () =>
      (await admin().get<{ data: InquiryOwner[] }>("/admin/inquiries/owners"))
        .data,
    staleTime: 1000 * 60 * 10,
  });
}

export function useInquiry(id: string | undefined) {
  return useQuery<{ data: InquiryWithActivity }, AxiosError<GenericError>>({
    queryKey: [...INQUIRY_KEY, "detail", id],
    queryFn: async () =>
      (
        await admin().get<{ data: InquiryWithActivity }>(
          `/admin/inquiries/${id}`,
        )
      ).data,
    enabled: Boolean(id),
  });
}

export function useUpdateInquiry(id: string) {
  const queryClient = useQueryClient();
  return useMutation<
    { data: Inquiry },
    AxiosError<GenericError>,
    InquiryUpdateBody
  >({
    mutationFn: async (body) =>
      (await admin().patch<{ data: Inquiry }>(`/admin/inquiries/${id}`, body))
        .data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INQUIRY_KEY }),
  });
}

export function useAddInquiryNote(id: string) {
  const queryClient = useQueryClient();
  return useMutation<
    { data: InquiryActivity },
    AxiosError<GenericError>,
    { note: string }
  >({
    mutationFn: async (body) =>
      (
        await admin().post<{ data: InquiryActivity }>(
          `/admin/inquiries/${id}/notes`,
          body,
        )
      ).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INQUIRY_KEY }),
  });
}
