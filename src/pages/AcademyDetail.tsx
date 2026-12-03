import type { RazorpayPaymentFailure } from "@/lib/types";
import { clientSafeText } from "@/lib/errors";
import { safeHref } from "@/lib/safeHref";
import { useState, useCallback, useEffect } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { Input } from "@/components1/ui/input";
import { PhoneInput } from "@/components1/ui/phone-input";
import { ArrowLeft, CheckCircle, Certificate, ArrowSquareOut } from "@phosphor-icons/react";
import { PageFrame } from "@/sfs/components/page/PageFrame";
import { CourseDetailLayout, RegisterPanel } from "@/sfs/components/course/CourseDetailLayout";
import { sessionStatus } from "@/lib/sessionTime";
import { useNow } from "@/hooks/useNow";
import { PageLoading } from "@/sfs/components/page/PageStatus";
import { toast } from "react-toastify";
import { useQuery, useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { api, queryClient } from "@/lib/api";
import {
  GenericError,
  GenericResponse,
  RazorpayOrderOptions,
} from "@/lib/types";
import {
  calculateDurationForEmail,
  formatDate,
  mutationErrorHandler,
  initializeRazorpay,
} from "@/lib/utils";
import Errorbox from "@/components/Errorbox";
import { useUser } from "@/lib/hooks";
import EnrolmentConfirmDialog from "@/components1/EnrolmentConfirmDialog";
import { RZPY_KEYID } from "@/Constants";
import { Rating, Textarea } from "@mantine/core";
import { FaLinkedin } from "react-icons/fa";


// Student training data structure
export type StudentTraining = {
  id: string;
  title: string;
  coverImg: string;
  startDate: string;
  endDate: string;
  description: string;
  createdAt: string;
  category?: string;
  course_type?: string;
  instructor: {
    firstName: string;
    lastName?: string;
    institutionName?: string;
  };
  link?: string;
  cost: string;
  location?: string;
  isEnrolled: boolean;
  displayFeedback: boolean;
  ratings: {
    feedback: string;
    rating: number;
    completedOn: string;
  }[];
  enrolments: {
    id: string;
    userId: string;
    trainingId: string;
    completedOn: string | null;
    createdAt: string;
    updatedAt?: string;
    certificateNo?: string;
    certificate?: string;
    transactions?: {
      amount: string;
      status: string;
    }[];
  }[];
  type: "ONLINE" | "OFFLINE" | "HYBRID";
  whoIsItFor?: string[];
  whatYouWillLearn?: string[];
};

// Hook to fetch single training
function useTraining(id?: string) {
  return useQuery<GenericResponse<StudentTraining>, AxiosError<GenericError>>({
    queryKey: ["trainings", id],
    queryFn: async () => {
      const response = await api().get(`/trainings/${id}`);
      return response.data;
    },
    staleTime: 1000 * 60 * 5,
    enabled: !!id,
  });
}
// Payment types
type CreatePaymentResponse = {
  amount: string;
  orderId: string;
};

function useEnroll(id?: string) {
  const nav = useNavigate();
  const location = useLocation();
  const loginUrl = `/login?returnTo=${encodeURIComponent(
    `${location.pathname}${location.search}${location.hash}`
  )}`;
  return useMutation<
    GenericResponse<CreatePaymentResponse>,
    AxiosError<GenericError>
  >({
    mutationFn: async () => {
      return (await api().post("/payments/create", { trainingId: id })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainings"] });
      queryClient.invalidateQueries({ queryKey: ["trainings", id] });
    },
    onError: (err) => mutationErrorHandler(err, nav, loginUrl),
  });
}

// Feedback submission hook
function useSubmitFeedback(id: string) {
  const navigate = useNavigate();
  const location = useLocation();
  const loginUrl = `/login?returnTo=${encodeURIComponent(
    `${location.pathname}${location.search}${location.hash}`
  )}`;
  return useMutation<
    GenericResponse,
    AxiosError<GenericError>,
    { rating: number; feedback: string }
  >({
    mutationFn: async ({ rating, feedback }) => {
      const response = await api().post(`/trainings/${id}/feedback`, {
        rating,
        feedback,
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["trainings", id] });
      toast.success(data.message || "Feedback submitted successfully!");
    },
    onError: (err) => {
      console.error("Feedback submission error:", err.response?.data);

      // Only redirect to login if it's an auth error
      if (err.status === 401) {
        mutationErrorHandler(err, navigate, loginUrl);
      }
    },
  });
}

// Rating and Feedback Component
function RatingAndFeedback({
  id,
  data,
  disabled,
}: {
  id: string;
  data: StudentTraining;
  disabled?: boolean;
}) {
  const [rating, setRating] = useState<number>(
    data.ratings ? data.ratings[0]?.rating : 0,
  );
  const [feedback, setFeedback] = useState<string>(
    data.ratings ? data.ratings[0]?.feedback : "",
  );
  const mutation = useSubmitFeedback(id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate({ rating, feedback });
  };

  return (
    <div className="space-y-4">
      <h4 className="t-heading">Rate & Review</h4>
      <Rating
        value={rating}
        onChange={setRating}
        className={disabled ? "opacity-80 pointer-events-none" : ""}
      />
      <Textarea
        rows={5}
        value={feedback}
        className={disabled ? "opacity-80 pointer-events-none" : ""}
        onChange={(event) => setFeedback(event.currentTarget.value)}
        placeholder="Enter feedback to apply for certificate"
      />
      <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={data.ratings?.length > 0 || mutation.isPending}>
        {data.ratings?.length > 0 ? "Already submitted" : "Submit feedback"}
      </button>
    </div>
  );
}
const AcademyDetail = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user: userData } = useUser();
  const { data: trainingData, isLoading, error } = useTraining(courseId);
  const { mutateAsync, isPending } = useEnroll(courseId);

  const course = trainingData?.data;
  const returnTo = encodeURIComponent(
    `${location.pathname}${location.search}${location.hash}`
  );
  const loginUrl = `/login?returnTo=${returnTo}`;

  // Check if user is enrolled
  const [confirmOpen, setConfirmOpen] = useState(false);
  /** Ticks every minute, so the page turns to "In progress" when the session starts. */
  const now = useNow();

  const isEnrolled = () => {
    if (!course) return false;
    if (course.isEnrolled) return true;
    return course.enrolments?.some((enrollment) =>
      enrollment.transactions?.some(
        (transaction) => transaction.status === "success",
      ),
    );
  };

  // Default values for incase of missing data
  const whoIsItFor = course?.whoIsItFor || [
    "Fresh graduates looking to specialize",
    "Working professionals seeking career advancement",
    "Researchers wanting to advance their skills",
    "Students interested in the field",
  ];

  const whatYouLearn = course?.whatYouWillLearn || [
    "Foundation and fundamentals",
    "Advanced techniques and methodologies",
    "Practical tools and software",
    "Research methodologies and project management",
    "Industry best practices and case studies",
  ];

  // Handle payment with full error handling and email
  const handlePayment = useCallback(async () => {
    try {
      const rzrpyInit = await initializeRazorpay();
      if (!rzrpyInit) return toast.error("Unable to initialize payment!");

      const paymentData = await mutateAsync();
      if (!paymentData.data) {
        toast.error("Something went wrong in creating payment!");
        return;
      }

      const order = paymentData.data;

      const options: RazorpayOrderOptions = {
        key: RZPY_KEYID,
        amount: Number(order.amount) * 100,
        currency: "INR",
        name: "STEM For Society",
        description: course?.title || "Course Enrollment",
        image: `${window.location.origin}/logo-01.png`,
        order_id: order.orderId,
        prefill: {
          name: [userData?.user?.firstName, userData?.user?.lastName]
            .filter(Boolean)
            .join(" "),
          email: userData?.user?.email,
          contact: userData?.user?.mobile,
        },
        async handler(response) {
          try {
            if ("error" in response) {
              // @ts-expect-error error handling
              toast.error(clientSafeText(response.error.reason));
              queryClient.invalidateQueries({ queryKey: ["trainings"] });
              queryClient.invalidateQueries({
                queryKey: ["trainings", courseId],
              });
              return;
            }

            /**
             * Confirm the payment with our own server before claiming success.
             * The checkout callback is the only moment Razorpay hands us the
             * signature, and /payments/verify-client is what flips the
             * transaction from "pending" to "success" and stores the payment
             * id. Without this call the money is taken but the enrolment never
             * shows up under My Courses. The webhook is a backstop for the
             * closed-tab case, not a substitute for this.
             */
            await api().post("/payments/verify-client", {
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });

            toast.success("Payment successful - you are now enrolled.");
            // Straight to My Courses: that is where the purchase now lives.
            navigate("/courses");

            // Force immediate refresh
            await queryClient.invalidateQueries({ queryKey: ["trainings"] });
            await queryClient.invalidateQueries({
              queryKey: ["trainings", courseId],
            });
            await queryClient.refetchQueries({
              queryKey: ["trainings", courseId],
            });

            // Send course registration email
            try {
              await api().post("/email/send-course-registration", {
                userEmail: userData?.user?.email,
                userName: userData?.user?.firstName,
                courseName: course?.title || "Course",
                amount: Number(order.amount),
                currency: "INR",
                paymentId: response.razorpay_payment_id,
                courseDuration: calculateDurationForEmail(
                  course?.startDate || "",
                  course?.endDate || "",
                ),
                startDate: formatDate(course?.startDate || ""),
                phoneNumber: userData?.user?.mobile,
              });
            } catch (emailError) {
              console.error(
                "Failed to send course registration email:",
                emailError,
              );
            }
          } catch (error) {
            console.error("Payment handler error:", error);
            toast.error(
              "Payment was received but could not be confirmed. Please contact support with Order ID: " +
                order.orderId,
              { autoClose: false, closeOnClick: false },
            );
            await queryClient.invalidateQueries({ queryKey: ["trainings"] });
            await queryClient.invalidateQueries({
              queryKey: ["trainings", courseId],
            });
          }
        },
      };

      // @ts-expect-error Razorpay global
      const rzp = new Razorpay(options);

      rzp.on("payment.failed", async (res: RazorpayPaymentFailure) => {
        console.error("Payment Failure:", res);
        toast.error("Payment failed! Reason:\n" + clientSafeText(res.error.description), {
          autoClose: false,
          closeOnClick: false,
        });
        toast.error(
          "Please note Order ID: " +
            res.error.metadata.order_id +
            "\n Payment ID: " +
            res.error.metadata.payment_id,
          { autoClose: false, closeOnClick: false },
        );
        await queryClient.invalidateQueries({ queryKey: ["trainings"] });
        await queryClient.invalidateQueries({
          queryKey: ["trainings", courseId],
        });
      });

      rzp.open();
    } catch (error) {
      if (error instanceof AxiosError) {
        if (error.status === 401) {
          toast.error("Please login again");
          return;
        }
      }
      console.error("Payment error:", error);
      toast.error("Something went wrong in the payment process");
    }
  }, [mutateAsync, userData, courseId, course]);

  // Handle registration
  const handleContinue = async () => {
    // A signed-out visitor opens the same dialog, which asks them to sign in
    // rather than bouncing them away the moment they show interest.
    if (!userData) {
      setConfirmOpen(true);
      return;
    }

    if (isEnrolled()) {
      toast.info("You are already enrolled in this course");
      return;
    }

    // Nothing is charged or created until the dialog is confirmed.
    setConfirmOpen(true);
  };

  /** Runs only after the visitor confirms in the dialog. */
  const handleConfirmEnrolment = async () => {
    setConfirmOpen(false);

    if (course?.cost === "0" || course?.cost === "free") {
      try {
        await api().post(`/trainings/${courseId}/enroll`);
        await queryClient.invalidateQueries({ queryKey: ["trainings", courseId] });
        toast.success("You are enrolled. Find it under My Courses.");
        navigate("/courses");
      } catch (err) {
        toast.error("Failed to enroll");
      }
      return;
    }

    await handlePayment();
  };

  const framed = (node: React.ReactNode) => (
    <PageFrame tone="surface">
      <div className="container-x pt-32 pb-16">{node}</div>
    </PageFrame>
  );
  if (isLoading) return <PageLoading label="Loading course…" />;
  if (error) return framed(<Errorbox message={error.message} />);

  if (!course) {
    return framed(
      <div className="card mx-auto max-w-xl px-6 py-14 text-center">
        <h2 className="t-title">Course not found</h2>
        <button type="button" className="btn btn-primary mt-6" onClick={() => navigate("/")}>
          Back to Courses
        </button>
      </div>,
    );
  }

  const terms: { dot: string; items: [string, string][] } =
    course.type === "OFFLINE"
      ? {
          dot: "text-brand",
          items: [
            ["Attendance:", "Arrive at the venue 20 minutes early for check-in and material collection."],
            ["Fees:", "Registration fees and refunds are processed strictly as per the Refund Policy."],
            ["Property:", "Participants are liable for any damage caused to venue equipment or tools."],
            ["Privacy:", "Personal info shared with STEM for Society and providers for registration."],
            ["Safety:", "Must follow all onsite safety protocols and venue-specific guidelines."],
          ],
        }
      : course.type === "HYBRID"
        ? {
            dot: "text-brand",
            items: [
              ["Access:", "Class link and venue details will be shared prior to the session. Join or arrive early."],
              ["Requirements:", "Stable internet for online; follow onsite safety protocols for offline attendance."],
              ["Fees:", "Registration fees and refunds are processed strictly as per the Refund Policy."],
              ["Privacy:", "Data shared with STEM for Society and providers per data protection laws."],
              ["Conduct:", "Unauthorized recording or distribution of digital content is prohibited."],
            ],
          }
        : {
            dot: "text-brand",
            items: [
              ["Access:", "Link shared on session day; join 10 minutes early for tech checks."],
              ["Requirements:", "Stable internet connection and functional audio/video hardware required."],
              ["Fees:", "Registration fees and refunds are processed strictly as per the Refund Policy."],
              ["Privacy:", "Data shared with STEM for Society and providers per data protection laws."],
              ["Conduct:", "Unauthorized recording or distribution of digital content is prohibited."],
            ],
          };

  const status = sessionStatus(course.startDate, course.endDate, now);

  return (
    <CourseDetailLayout
      title={course.title}
      summary={course.description}
      category={course.category || "Professional Program"}
      coverImg={course.coverImg}
      topActions={
        <button type="button" onClick={() => navigate(-1)} className="nudge inline-flex items-center gap-2 text-ink/70 underline decoration-ink/20 underline-offset-4 hover:text-deep">
          <ArrowLeft size={16} aria-hidden="true" />
          Back
        </button>
      }
      status={status}
      startIso={course.startDate}
      endIso={course.endDate}
      mode={course.type}
      location={course.location || undefined}
      description={course.description}
      instructor={{
        name: `${course.instructor?.firstName ?? ""} ${course.instructor?.lastName ?? ""}`.trim(),
        institution: course.instructor?.institutionName,
      }}
      whoIsItFor={whoIsItFor}
      whatYouLearn={whatYouLearn}
      terms={terms.items}
      sidebar={
        !isEnrolled() ? (
          <RegisterPanel
            cost={course.cost}
            status={status}
            mode={course.type}
            onRegister={handleContinue}
            pending={isPending}
            startIso={course.startDate}
          />
        ) : (
          <div className="grid gap-5">
            {/* Already Enrolled Card */}
            <div className="rounded-card bg-green-700 p-6 text-center text-white sm:p-7">
              <CheckCircle size={52} weight="fill" className="mx-auto mb-3" aria-hidden="true" />
              <h3 className="t-heading !text-white">You're Enrolled!</h3>
              <p className="t-small mt-1 text-white/85">You have successfully registered for this course</p>

              {course.enrolments?.length > 0 && (
                <div className="t-small mt-5 rounded-control bg-white/10 p-4 text-left">
                  <p>
                    Enrolled on: <span className="font-medium">{formatDate(course.enrolments[0]?.createdAt)}</span>
                  </p>
                  {safeHref(course.link) && (
                    <p className="mt-1">
                      Course Link:{" "}
                      <a href={safeHref(course.link)} target="_blank" rel="noopener noreferrer" className="font-medium underline">
                        Access Course
                      </a>
                    </p>
                  )}
                </div>
              )}

              {safeHref(course.link) && (
                <a href={safeHref(course.link)} target="_blank" rel="noopener noreferrer" className="btn btn-inverse mt-5 w-full !text-green-800">
                  <ArrowSquareOut size={18} aria-hidden="true" />
                  Access Course
                </a>
              )}
            </div>

            {/* Certificate Section */}
            {course.enrolments?.[0]?.certificate && (
              <div className="card grid gap-4 border-green-600 p-6 text-center">
                <Certificate size={44} className="mx-auto text-green-700" aria-hidden="true" />
                <div>
                  <h4 className="t-heading text-green-800">Congratulations!</h4>
                  <p className="t-small mt-1 text-ink/70">You have successfully completed the training and earned a certificate!</p>
                </div>
                <div className="grid gap-3">
                  <Link target="_blank" to={course.enrolments[0].certificate} className="btn btn-primary">
                    <Certificate size={18} aria-hidden="true" />
                    Download Certificate
                  </Link>
                  <Link
                    target="_blank"
                    to={`https://www.linkedin.com/shareArticle?mini=true&url=${course.enrolments[0].certificate}&text=Hello connections! I have completed a course with STEM for society website and have earned a certificate on ${course.title}`}
                    className="btn btn-secondary"
                  >
                    <FaLinkedin size={16} aria-hidden="true" />
                    Share on LinkedIn
                  </Link>
                </div>
              </div>
            )}

            {/* Feedback Section */}
            {course.displayFeedback && (
              <div className="card p-6">
                <RatingAndFeedback data={course} id={courseId!} disabled={course.ratings?.length > 0} />
              </div>
            )}
          </div>
        )
      }
    >
      <EnrolmentConfirmDialog
        opened={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmEnrolment}
        user={userData?.user ?? null}
        courseTitle={course.title}
        cost={course.cost}
        startDate={course.startDate ? formatDate(course.startDate) : null}
        isProcessing={isPending}
        loginUrl={loginUrl}
      />
    </CourseDetailLayout>
  );
};

export default AcademyDetail;
