import { useQuery } from "@tanstack/react-query";
import { AxiosError } from "axios";
import type { PartnerTrainingResponse } from "../pages/partner/PartnerTrainings";
import { api } from "./api";
import { GenericError, GenericResponse } from "./types";

/** The partner's own course list; shared by the trainings page and the home stats. */
export function usePartnerTrainings({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<
    GenericResponse<PartnerTrainingResponse[]>,
    AxiosError<GenericError>
  >({
    queryKey: ["partner", "trainings"],
    enabled,
    queryFn: async () => {
      return (await api("partnerAuth").get("/partner/trainings")).data;
    },
    staleTime: 1000 * 60 * 5,
  });
}
