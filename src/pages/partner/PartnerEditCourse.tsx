import {
  ActionIcon,
  Button,
  Card,
  Container,
  FileInput,
  Grid,
  Group,
  Modal,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from "@mantine/core";
import { DateInput, TimeInput } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import {
  ChevronLeft,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import * as z from "zod";
import Loading from "../../components/Loading";
import PartnerErrorHandler from "../../components/PartnerErrorHandler";
import { api } from "../../lib/api";
import { zodFormResolver } from "../../lib/zodFormResolver";
import { getApprovalStatus } from "../../lib/approvalStatus";
import {
  ACADEMY_SKILL_OPTIONS,
  academySkillOf,
  courseFieldsFor,
  FINISHING_SCHOOL_LEVEL_OPTIONS,
  finishingSchoolLevelOf,
  isAcademySkill,
  isValidCategory,
} from "../../lib/courseCategories";
import { GenericError, GenericResponse } from "../../lib/types";
import { mutationErrorHandler } from "../../lib/utils";
import { PartnerTrainingResponse } from "./PartnerTrainings";

const DELIVERY_TYPES = ["ONLINE", "OFFLINE", "HYBRID"] as const;
type DeliveryType = (typeof DELIVERY_TYPES)[number];

function isDeliveryType(value: unknown): value is DeliveryType {
  return (
    typeof value === "string" &&
    (DELIVERY_TYPES as readonly string[]).includes(value)
  );
}

/** Online and hybrid courses are joined through the meeting link. */
function needsMeetingLink(type: DeliveryType) {
  return type === "ONLINE" || type === "HYBRID";
}

const courseFormSchema = z
  .object({
    title: z.string().min(3, "Title must be at least 3 characters"),
    description: z
      .string()
      .min(10, "Description must be at least 10 characters"),
    // The Our Academy programme; sent to the API as course_type + category.
    academySkill: z
      .string()
      // Typed as boolean: a type guard here would narrow the field and forbid
      // the "" an older course starts with.
      .refine(
        (v): boolean => isAcademySkill(v),
        "Choose an Our Academy programme",
      ),
    // Finishing School only: the level, sent as the category.
    level: z.string(),
    // Matches the API, which rejects a price below ₹10.
    cost: z.number().min(10, "Cost must be at least ₹10"),
    type: z.enum(DELIVERY_TYPES),
    location: z.string().optional(),
    // Sent to the API as `trainingLink`.
    link: z.string().url("Must be a valid URL").nullable().or(z.literal("")),
    startDate: z.date({ error: "Start date is required" }),
    endDate: z.date({ error: "End date is required" }),
    // Not saved on their own: merged into startDate / endDate before sending.
    startTime: z.string().min(1, "Start time is required"),
    endTime: z.string().min(1, "End time is required"),
    whoIsItFor: z
      .array(z.string())
      .refine((items) => items.some((i) => i.trim()), "Add at least one entry"),
    whatYouWillLearn: z
      .array(z.string())
      .refine((items) => items.some((i) => i.trim()), "Add at least one entry"),
    // Not saved by the API (lessons are not part of the update contract).
    lessons: z.array(
      z.object({
        title: z.string().min(3, "Lesson title is required"),
        content: z.string().min(10, "Lesson content is required"),
        type: z.enum(["ONLINE", "OFFLINE"]),
        video: z
          .string()
          .url("Valid URL required")
          .nullable()
          .or(z.literal("")),
        lastDate: z.date({ error: "Lesson date is required" }),
      }),
    ),
  })
  /**
   * An online or hybrid course is unattendable without a joining link, so it
   * must not be saved without one. Mirrors the same rule on the create form
   * and API.
   */
  .refine((v) => !needsMeetingLink(v.type) || Boolean(v.link && v.link.trim()), {
    path: ["link"],
    message: "A meeting link is required for online and hybrid courses",
  })
  .refine(
    (v) =>
      v.academySkill !== "Finishing School" ||
      isValidCategory("Finishing School", v.level),
    { path: ["level"], message: "Choose a level" },
  );

type CourseFormValues = z.infer<typeof courseFormSchema>;

type UpdateCourseResponse = GenericResponse & { requiresReapproval?: boolean };

/** Bullet points may arrive as an array or as a JSON-encoded string. */
function parseBulletPoints(val: unknown): string[] {
  if (Array.isArray(val)) {
    const items = val.filter((i): i is string => typeof i === "string");
    return items.length ? items : [""];
  }
  if (typeof val === "string") {
    try {
      const parsed: unknown = JSON.parse(val);
      if (Array.isArray(parsed)) return parseBulletPoints(parsed);
      return [val];
    } catch {
      return [val];
    }
  }
  return [""];
}

function toTimeString(date: Date | string | null) {
  return date
    ? new Date(date).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "";
}

export default function PartnerEditCourse() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [confirmOpened, setConfirmOpened] = useState(false);
  /**
   * An older course whose saved pair maps to no programme: the partner must
   * choose one. Holds its old category ("" when it had none).
   */
  const [staleCategory, setStaleCategory] = useState<string | null>(null);

  const { data: trainingData, isLoading, error } = useQuery<
    GenericResponse<PartnerTrainingResponse>,
    AxiosError<GenericError>
  >({
    queryKey: ["partner", "trainings", id],
    queryFn: async () =>
      (await api("partnerAuth").get(`/partner/trainings/${id}`)).data,
  });

  const form = useForm<CourseFormValues>({
    initialValues: {
      title: "",
      description: "",
      academySkill: "",
      level: "",
      cost: 0,
      type: "ONLINE",
      location: "",
      link: "",
      startDate: new Date(),
      endDate: new Date(),
      startTime: "",
      endTime: "",
      whoIsItFor: [""],
      whatYouWillLearn: [""],
      lessons: [
        {
          title: "",
          content: "",
          type: "ONLINE",
          video: "",
          lastDate: new Date(),
        },
      ],
    },
    validate: zodFormResolver(courseFormSchema),
  });

  useEffect(() => {
    if (trainingData?.data) {
      const t = trainingData.data;
      const academySkill = academySkillOf(t);
      setStaleCategory(academySkill ? null : (t.category ?? ""));

      form.setValues({
        title: t.title || "",
        description: t.description || "",
        academySkill: academySkill ?? "",
        level: finishingSchoolLevelOf(t) ?? "",
        cost: Number(t.cost) || 0,
        type: isDeliveryType(t.type) ? t.type : "ONLINE",
        location: t.location || "",
        link: t.link || "",
        startDate: t.startDate ? new Date(t.startDate) : new Date(),
        endDate: t.endDate ? new Date(t.endDate) : new Date(),
        startTime: toTimeString(t.startDate),
        endTime: toTimeString(t.endDate),
        whoIsItFor: parseBulletPoints(t.whoIsItFor),
        whatYouWillLearn: parseBulletPoints(t.whatYouWillLearn),
        lessons: (t.lessons || []).map((l) => ({
          title: l.title || "",
          content: l.content || "",
          type: l.type === "OFFLINE" ? "OFFLINE" : "ONLINE",
          video: l.video || "",
          lastDate: l.lastDate ? new Date(l.lastDate) : new Date(),
        })),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainingData]);

  const updateMutation = useMutation<
    UpdateCourseResponse,
    AxiosError<GenericError>,
    FormData
  >({
    mutationFn: async (formData) => {
      return (
        await api("partnerAuth").patch(`/partner/trainings/${id}`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        })
      ).data;
    },
    onSuccess: (res) => {
      toast.success(res.message || "Course updated successfully");
      if (res.requiresReapproval) {
        toast.info(
          "Your changes sent this course back for admin approval. It will go live again once approved.",
        );
      }
      queryClient.invalidateQueries({ queryKey: ["partner", "trainings"] });
      navigate(`/partner/trainings/${id}`);
    },
    onError: (err) => mutationErrorHandler(err, navigate, "/partner/signin"),
  });

  const isApproved = getApprovalStatus(trainingData?.data) === "approved";
  // Read-only: the payout share is set by the admin, never by this form.
  const payoutCut = trainingData?.data.cut ?? 70;

  /** The form's date plus its "HH:mm" time, as one moment. */
  const withTime = (date: Date, time: string) => {
    const moment = new Date(date);
    const [hours, minutes] = time.split(":").map(Number);
    moment.setHours(hours, minutes, 0, 0);
    return moment;
  };

  /**
   * Whether this save changes what the backend re-reviews: price, dates, title
   * or course type. Dates are compared to the minute, because the form keeps
   * no seconds; price as a number, because the API stores "1500.00".
   */
  const changesNeedReapproval = (values: CourseFormValues) => {
    const t = trainingData?.data;
    if (!t) return false;
    const courseType = isAcademySkill(values.academySkill)
      ? courseFieldsFor(values.academySkill, values.level).courseType
      : "";
    const minute = (value: Date | string | null | undefined) =>
      value ? Math.floor(new Date(value).getTime() / 60000) : null;
    return (
      values.title.trim() !== (t.title ?? "").trim() ||
      Number(values.cost) !== Number(t.cost ?? 0) ||
      courseType !== (t.courseType ?? "") ||
      minute(withTime(values.startDate, values.startTime)) !== minute(t.startDate) ||
      minute(withTime(values.endDate, values.endTime)) !== minute(t.endDate)
    );
  };

  const handleSubmit = (values: CourseFormValues) => {
    // Already enforced by the schema; narrows the type.
    if (!isAcademySkill(values.academySkill)) return;
    const { courseType, category } = courseFieldsFor(
      values.academySkill,
      values.level,
    );
    const formData = new FormData();
    const start = withTime(values.startDate, values.startTime);
    const end = withTime(values.endDate, values.endTime);

    // Listed field by field so nothing the API does not accept (cut, link,
    // startTime, endTime) leaks into the request.
    const payload: Record<string, string> = {
      title: values.title,
      description: values.description,
      course_type: courseType,
      category,
      cost: String(values.cost),
      type: values.type,
      location: values.location ?? "",
      trainingLink: needsMeetingLink(values.type) ? (values.link ?? "") : "",
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      whoIsItFor: JSON.stringify(values.whoIsItFor.filter((i) => i.trim())),
      whatYouWillLearn: JSON.stringify(
        values.whatYouWillLearn.filter((i) => i.trim()),
      ),
      lessons: JSON.stringify(
        values.lessons.map((l) => ({
          ...l,
          lastDate: l.lastDate.toISOString(),
        })),
      ),
    };

    Object.entries(payload).forEach(([key, value]) => {
      formData.append(key, value);
    });

    if (coverImage) {
      formData.append("cover", coverImage);
    }

    updateMutation.mutate(formData);
  };

  const handleSave = () => {
    const validation = form.validate();
    if (validation.hasErrors) {
      toast.error("Please fix the errors in the form before saving.");
      return;
    }
    if (isApproved && changesNeedReapproval(form.getValues())) {
      setConfirmOpened(true);
      return;
    }
    form.onSubmit(handleSubmit)();
  };

  if (isLoading) return <Loading />;
  if (error) return <PartnerErrorHandler error={error} />;

  return (
    <Container size="xl" py="xl">
      {/* Approved courses go back to review when key details change */}
      <Modal
        opened={confirmOpened}
        onClose={() => setConfirmOpened(false)}
        title="Save changes to an approved course?"
        centered
        radius="md"
      >
        <Stack gap="md">
          <Text size="sm">
            This course is approved and live. You have changed its price,
            dates, title or programme, which sends it back for admin approval;
            it will not be shown as live until it is approved again.
          </Text>
          <Group justify="flex-end" gap="sm" mt="md">
            <Button
              variant="subtle"
              radius="md"
              onClick={() => setConfirmOpened(false)}
            >
              Cancel
            </Button>
            <Button
              radius="md"
              loading={updateMutation.isPending}
              onClick={() => {
                setConfirmOpened(false);
                form.onSubmit(handleSubmit)();
              }}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Save Changes
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Stack gap="xl">
        <Group justify="space-between" align="center">
          <Group gap="sm">
            <Link to="/partner/trainings">
              <ActionIcon variant="subtle" size="lg" radius="md">
                <ChevronLeft size={24} />
              </ActionIcon>
            </Link>
            <div>
              <Title order={2} className="text-gray-900">
                Edit Training Course
              </Title>
              <Text size="sm" c="dimmed">
                Modify your course details and curriculum
              </Text>
            </div>
          </Group>
          <Button
            size="md"
            radius="md"
            onClick={handleSave}
            loading={updateMutation.isPending}
            className="bg-blue-600 hover:bg-blue-700"
          >
            Save Changes
          </Button>
        </Group>

        <form>
          <Grid gutter="xl">
            {/* Basic Information */}
            <Grid.Col span={{ base: 12, md: 8 }}>
              <Stack gap="md">
                <Card withBorder radius="md" p="xl" className="shadow-sm">
                  <Stack gap="lg">
                    <Title order={4}>Basic Information</Title>
                    <TextInput
                      label="Course Title"
                      placeholder="e.g. Advanced STEM Leadership"
                      required
                      {...form.getInputProps("title")}
                      radius="md"
                    />
                    <Textarea
                      label="Course Description"
                      placeholder="Describe what this course is about..."
                      required
                      minRows={4}
                      {...form.getInputProps("description")}
                      radius="md"
                    />
                    <Grid>
                      <Grid.Col span={{ base: 12, sm: 6 }}>
                        <Select
                          label="Our Academy programme"
                          placeholder="Choose a programme"
                          description={
                            staleCategory !== null && !form.values.academySkill
                              ? staleCategory
                                ? `"${staleCategory}" is not one of the Our Academy programmes. Choose one.`
                                : "This course has no Our Academy programme yet. Choose one."
                              : undefined
                          }
                          data={ACADEMY_SKILL_OPTIONS}
                          required
                          allowDeselect={false}
                          {...form.getInputProps("academySkill")}
                          value={form.values.academySkill || null}
                          onChange={(value) => {
                            if (!isAcademySkill(value)) return;
                            if (value !== form.values.academySkill) {
                              form.setFieldValue("level", "");
                            }
                            form.setFieldValue("academySkill", value);
                          }}
                          radius="md"
                        />
                      </Grid.Col>
                      {form.values.academySkill === "Finishing School" && (
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                          <Select
                            label="Level"
                            placeholder="Choose a level"
                            data={FINISHING_SCHOOL_LEVEL_OPTIONS}
                            required
                            allowDeselect={false}
                            {...form.getInputProps("level")}
                            value={form.values.level || null}
                            onChange={(value) =>
                              form.setFieldValue("level", value ?? "")
                            }
                            radius="md"
                          />
                        </Grid.Col>
                      )}
                      <Grid.Col span={{ base: 12, sm: 6 }}>
                        <NumberInput
                          label="Course Cost (₹)"
                          placeholder="Minimum ₹10"
                          min={10}
                          required
                          {...form.getInputProps("cost")}
                          radius="md"
                        />
                      </Grid.Col>
                    </Grid>
                  </Stack>
                </Card>

                {/* Logistics & Schedule */}
                <Card withBorder radius="md" p="xl" className="shadow-sm">
                  <Stack gap="lg">
                    <Title order={4}>Logistics & Schedule</Title>
                    <Grid>
                      <Grid.Col span={{ base: 12, sm: 6 }}>
                        <Select
                          label="Delivery Type"
                          data={[
                            { label: "Online", value: "ONLINE" },
                            { label: "Offline", value: "OFFLINE" },
                            { label: "Hybrid", value: "HYBRID" },
                          ]}
                          required
                          allowDeselect={false}
                          {...form.getInputProps("type")}
                          radius="md"
                        />
                      </Grid.Col>
                      {needsMeetingLink(form.values.type) && (
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                          <TextInput
                            label="Meeting Link"
                            withAsterisk
                            placeholder="Zoom/Meet URL"
                            {...form.getInputProps("link")}
                            radius="md"
                          />
                        </Grid.Col>
                      )}
                      {form.values.type !== "ONLINE" && (
                        <Grid.Col span={{ base: 12, sm: 6 }}>
                          <TextInput
                            label="Physical Location"
                            placeholder="Venue address"
                            {...form.getInputProps("location")}
                            radius="md"
                          />
                        </Grid.Col>
                      )}
                    </Grid>

                    <Grid gutter="md">
                      <Grid.Col span={{ base: 12, sm: 6 }}>
                        <DateInput
                          label="Start Date"
                          required
                          {...form.getInputProps("startDate")}
                          radius="md"
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 6 }}>
                        <TimeInput
                          label="Start Time"
                          required
                          {...form.getInputProps("startTime")}
                          radius="md"
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 6 }}>
                        <DateInput
                          label="End Date"
                          required
                          {...form.getInputProps("endDate")}
                          radius="md"
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 6 }}>
                        <TimeInput
                          label="End Time"
                          required
                          {...form.getInputProps("endTime")}
                          radius="md"
                        />
                      </Grid.Col>
                    </Grid>
                  </Stack>
                </Card>

                {/* Course Content / Curriculum */}
                <Card withBorder radius="md" p="xl" className="shadow-sm">
                  <Stack gap="lg">
                    <Group justify="space-between">
                      <Title order={4}>Curriculum (Lessons)</Title>
                      <Button
                        variant="light"
                        size="xs"
                        leftSection={<Plus size={14} />}
                        onClick={() =>
                          form.insertListItem("lessons", {
                            title: "",
                            content: "",
                            type: "ONLINE",
                            video: "",
                            lastDate: new Date(),
                          })
                        }
                      >
                        Add Lesson
                      </Button>
                    </Group>

                    {form.values.lessons.map((_, index) => (
                      <Card key={index} withBorder radius="sm" p="md" bg="gray.0">
                        <Stack gap="sm">
                          <Group justify="space-between">
                            <Text fw={600} size="sm">Lesson #{index + 1}</Text>
                            <ActionIcon
                              color="red"
                              variant="subtle"
                              onClick={() => form.removeListItem("lessons", index)}
                              disabled={form.values.lessons.length === 1}
                            >
                              <Trash2 size={16} />
                            </ActionIcon>
                          </Group>
                          <TextInput
                            label="Lesson Title"
                            placeholder="What will be covered?"
                            required
                            {...form.getInputProps(`lessons.${index}.title`)}
                            radius="md"
                          />
                          <Textarea
                            label="Brief Content"
                            placeholder="Topics, exercises, or instructions..."
                            required
                            {...form.getInputProps(`lessons.${index}.content`)}
                            radius="md"
                          />
                          <Grid>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                              <DateInput
                                label="Scheduled Date"
                                required
                                {...form.getInputProps(`lessons.${index}.lastDate`)}
                                radius="md"
                              />
                            </Grid.Col>
                            <Grid.Col span={{ base: 12, sm: 6 }}>
                              <TextInput
                                label="Video/Resource URL (Optional)"
                                placeholder="YouTube/Drive Link"
                                {...form.getInputProps(`lessons.${index}.video`)}
                                radius="md"
                              />
                            </Grid.Col>
                          </Grid>
                        </Stack>
                      </Card>
                    ))}
                  </Stack>
                </Card>
              </Stack>
            </Grid.Col>

            {/* Sidebar Widgets */}
            <Grid.Col span={{ base: 12, md: 4 }}>
              <Stack gap="md">
                {/* Media Upload */}
                <Card withBorder radius="md" p="xl" className="shadow-sm">
                  <Stack gap="md">
                    <Title order={4} size="h5">Course Media</Title>
                    <FileInput
                      label="Change Cover Image"
                      placeholder={trainingData?.data.coverImg ? "Image already exists" : "Choose new image"}
                      leftSection={<Upload size={16} />}
                      accept="image/*"
                      onChange={setCoverImage}
                      radius="md"
                    />
                    {trainingData?.data.coverImg && !coverImage && (
                      <div className="mt-2 text-center">
                        <img
                          src={trainingData.data.coverImg}
                          alt="Current cover"
                          className="w-full h-32 object-cover rounded-md border"
                        />
                        <Text size="xs" c="dimmed" mt={4}>Current active cover</Text>
                      </div>
                    )}
                  </Stack>
                </Card>

                {/* Target Audience & Outcomes */}
                <Card withBorder radius="md" p="xl" className="shadow-sm">
                  <Stack gap="lg">
                    <Title order={4} size="h5">Additional Details</Title>
                    
                    <Stack gap="xs">
                      <Group justify="space-between">
                        <Text size="sm" fw={600}>Who is it for?</Text>
                        <ActionIcon 
                          size="xs" 
                          variant="light" 
                          onClick={() => form.insertListItem("whoIsItFor", "")}
                        >
                          <Plus size={12} />
                        </ActionIcon>
                      </Group>
                      {form.values.whoIsItFor.map((_, index) => (
                        <Group key={index} gap="xs">
                          <TextInput
                            placeholder="e.g. Graduate Students"
                            style={{ flex: 1 }}
                            {...form.getInputProps(`whoIsItFor.${index}`)}
                            radius="md"
                          />
                          <ActionIcon
                            color="red"
                            variant="subtle"
                            onClick={() => form.removeListItem("whoIsItFor", index)}
                            disabled={form.values.whoIsItFor.length === 1}
                          >
                            <Trash2 size={14} />
                          </ActionIcon>
                        </Group>
                      ))}
                    </Stack>

                    <Stack gap="xs">
                      <Group justify="space-between">
                        <Text size="sm" fw={600}>Key Outcomes</Text>
                        <ActionIcon 
                          size="xs" 
                          variant="light" 
                          onClick={() => form.insertListItem("whatYouWillLearn", "")}
                        >
                          <Plus size={12} />
                        </ActionIcon>
                      </Group>
                      {form.values.whatYouWillLearn.map((_, index) => (
                        <Group key={index} gap="xs">
                          <TextInput
                            placeholder="e.g. Learn UI components"
                            style={{ flex: 1 }}
                            {...form.getInputProps(`whatYouWillLearn.${index}`)}
                            radius="md"
                          />
                          <ActionIcon
                            color="red"
                            variant="subtle"
                            onClick={() => form.removeListItem("whatYouWillLearn", index)}
                            disabled={form.values.whatYouWillLearn.length === 1}
                          >
                            <Trash2 size={14} />
                          </ActionIcon>
                        </Group>
                      ))}
                    </Stack>
                  </Stack>
                </Card>

                {/* Instructor Payout Info (Read-only for safety/reference) */}
                <Card withBorder radius="md" p="xl" className="bg-blue-50/50">
                  <Stack gap="xs">
                    <Text fw={600} size="sm">Partner Payout</Text>
                    <Text size="xl" fw={700} c="blue">{payoutCut}%</Text>
                    <Text size="xs" c="dimmed">You will receive {payoutCut}% of the enrollment fees. This is set globally for your institution.</Text>
                  </Stack>
                </Card>
              </Stack>
            </Grid.Col>
          </Grid>
        </form>
      </Stack>
    </Container>
  );
}
