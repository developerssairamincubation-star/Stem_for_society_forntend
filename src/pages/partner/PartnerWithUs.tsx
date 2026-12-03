import {
  Checkbox,
  PasswordInput,
  SegmentedControl,
  TagsInput,
  TextInput,
} from "@mantine/core";
import { useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { AuthShell } from "@/sfs/components/auth/AuthShell";
import { useMediaQuery } from "@/sfs/hooks/useMediaQuery";
import { usePartnerSignupOtp } from "@/hooks/usePartnerSignupOtp";
import { api } from "../../lib/api";
import { usePartner } from "../../lib/hooks";
import { GenericError, GenericResponse } from "../../lib/types";
import { mutationErrorHandler } from "../../lib/utils";
import { 
  isValidEmail, 
  isValidPhone, 
  isValidPincode, 
  isValidGst 
} from "../../lib/validation";

type PartnerSignUpForm = {
  companyName: string;
  email: string;
  hasGst: boolean;
  cinOrGst: string;
  instructorName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  acceptTerms: boolean;
  password: string;
  city: string;
  state: string;
  pincode: string;
  signUpAs: "individual" | "institution";
  trainingTopics?: string[];
};

/** What /partner/auth/register receives: the form plus the emailed code. */
type PartnerSignUpPayload = PartnerSignUpForm & { otp: string };

function usePartnerSignUp() {
  const navigate = useNavigate();
  return useMutation<
    GenericResponse,
    AxiosError<GenericError>,
    PartnerSignUpPayload,
    unknown
  >({
    mutationFn: async (data: PartnerSignUpPayload) => {
      const response = await api().post("/partner/auth/register", data);
      return response.data;
    },
    onSuccess: () => {
      toast.success("Registration successful!");
      navigate("/partner/signin");
    },
    onError: (err) => mutationErrorHandler(err),
  });
}

function PartnerSignUp() {
  const { user } = usePartner();

  // Stack the sign-up choice on phones, where the long label was cut off.
  const isPhone = useMediaQuery("(max-width: 639.98px)");
  const [formData, setFormData] = useState<PartnerSignUpForm>({
    companyName: "",
    email: "",
    hasGst: true,
    cinOrGst: "",
    instructorName: "",
    phone: "",
    addressLine1: "",
    acceptTerms: false,
    city: "",
    password: "",
    state: "",
    pincode: "",
    signUpAs: "individual",
  });

  const registerMutation = usePartnerSignUp();
  const signupOtp = usePartnerSignupOtp();

  const sendOtp = () => {
    if (!formData.email || !isValidEmail(formData.email)) {
      return toast.error("Please enter a valid email address first");
    }
    void signupOtp.sendOtp({
      email: formData.email,
      institutionName: formData.companyName || formData.instructorName,
      mobile: formData.phone,
    });
  };

  const handleSubmit = () => {
    if (!formData.acceptTerms) {
      return toast.error("Accept terms to continue!");
    }

    // Backend-matching validations
    if (formData.signUpAs === "institution") {
      if (!formData.companyName) return toast.error("Company name is required");
      if (formData.hasGst) {
        if (!formData.cinOrGst) return toast.error("GST number is required");
        if (!isValidGst(formData.cinOrGst)) return toast.error("Invalid GST format (Example: 22AAAAA0000A1Z5)");
      }
    }

    if (!formData.instructorName) return toast.error("Instructor name is required");
    if (formData.instructorName.length > 50) return toast.error("Instructor name must be under 50 characters");
    
    if (!formData.phone) return toast.error("Phone number is required");
    if (!isValidPhone(formData.phone)) return toast.error("Invalid mobile number (Starts with 6-9, 10 digits)");

    if (!formData.city) return toast.error("City is required");
    if (!formData.state) return toast.error("State is required");
    
    if (!formData.pincode) return toast.error("Pincode is required");
    if (!isValidPincode(formData.pincode)) return toast.error("Invalid pincode (Exactly 6 digits)");

    if (!formData.email) return toast.error("Email is required");
    if (!isValidEmail(formData.email)) return toast.error("Invalid email format");

    if (!formData.password) return toast.error("Password is required");
    if (formData.password.length < 6) return toast.error("Password must be at least 6 characters");

    if (!signupOtp.otpSent) return toast.error("Please verify your email: send an OTP first");
    if (!signupOtp.isOtpValid) return toast.error("Please enter the 6-digit OTP sent to your email");

    registerMutation.mutate(
      { ...formData, otp: signupOtp.otp },
      { onError: signupOtp.captureRegisterError },
    );
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = event.target;
    // A code is only good for the address it was mailed to.
    if (name === "email" && signupOtp.otpSent && value !== formData.email) {
      signupOtp.resetOtp();
    }
    setFormData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  if (user) return <Navigate to={"/partner"} />;

  return (
    <AuthShell
      scene="partnerSignup"
      wide
      title="Partner with us"
      description="We invite individuals, startups, and corporations to collaborate with STEM for Society in developing an innovative course focused on enhancing technological and Hands on experience. This partnership aims to create educational opportunities that empower participants to address real-world challenges. If you are interested in joining this impactful initiative, please fill up the form below."
      brandTitle="Innovate, Incubate and Impact"
      brandText="Join us to innovate, incubate and impact."
      footer={
        <>
          Have an account?{" "}
          <Link to="/partner/signin" className="font-medium text-deep underline-offset-4 hover:underline">
            Log In
          </Link>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <SegmentedControl
          data={[
            { label: "I'm an individual", value: "individual" },
            { label: "We're an institution / corporate", value: "institution" },
          ]}
          className="sm:col-span-2"
          orientation={isPhone ? "vertical" : "horizontal"}
          onChange={(e) =>
            setFormData((prev) => ({
              ...prev,
              signUpAs: e as PartnerSignUpForm["signUpAs"],
            }))
          }
        />
        {formData.signUpAs === "institution" && (
          <>
            <TextInput
              label="Company Name"
              placeholder="Enter your company name"
              size="md"
              className="sm:col-span-2"
              required
              name="companyName"
              value={formData.companyName}
              onChange={handleInputChange}
            />

            <Checkbox
              label="Do you have GST?"
              name="hasGst"
              checked={formData.hasGst}
              onChange={(e) => setFormData(prev => ({ ...prev, hasGst: e.currentTarget.checked }))}
              className="sm:col-span-2"
            />
            {formData.hasGst && (
              <TextInput
                label="GST No."
                placeholder="Enter your GST"
                size="md"
                className="sm:col-span-2"
                required
                name="cinOrGst"
                value={formData.cinOrGst}
                onChange={handleInputChange}
              />
            )}
          </>
        )}
        <TextInput
          label="Instructor name"
          placeholder="Enter your name"
          size="md"
          required
          name="instructorName"
          value={formData.instructorName}
          onChange={handleInputChange}
        />
        <TextInput
          label="Phone No."
          placeholder="Enter your phone"
          size="md"
          required
          name="phone"
          value={formData.phone}
          onChange={handleInputChange}
        />
        {formData.signUpAs === "institution" && (
          <>
            <TextInput
              label="Address Line 1"
              placeholder=""
              size="md"
              required
              name="addressLine1"
              value={formData.addressLine1}
              onChange={handleInputChange}
            />
            <TextInput
              label="Address Line 2"
              placeholder=""
              size="md"
              name="addressLine2"
              value={formData.addressLine2}
              onChange={handleInputChange}
            />
          </>
        )}
        <TextInput
          label="City"
          placeholder=""
          size="md"
          name="city"
          required
          value={formData.city}
          onChange={handleInputChange}
        />
        <TextInput
          label="State"
          placeholder=""
          size="md"
          name="state"
          required
          value={formData.state}
          onChange={handleInputChange}
        />
        <TextInput
          label="Pincode"
          placeholder=""
          size="md"
          name="pincode"
          type="number"
          required
          value={formData.pincode}
          onChange={handleInputChange}
        />
        <TagsInput
          type="text"
          placeholder="Add topics"
          label="Topics that you will be teaching"
          description={"Press enter after each topic"}
          size="md"
          className="sm:col-span-2"
          value={formData.trainingTopics}
          onChange={(values) =>
            setFormData((prev) => ({ ...prev, trainingTopics: values }))
          }
        />
        <TextInput
          label="Email Address"
          placeholder="Enter your email"
          size="md"
          type="email"
          required
          name="email"
          value={formData.email}
          onChange={handleInputChange}
        />
        <PasswordInput
          autoComplete="new-password"
          label="Password"
          placeholder="••••••••"
          size="md"
          required
          name="password"
          value={formData.password}
          onChange={handleInputChange}
        />
        <div className="grid gap-2 sm:col-span-2">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={sendOtp}
              className="btn btn-secondary shrink-0"
              disabled={
                !formData.email ||
                signupOtp.isSending ||
                (signupOtp.otpSent && !signupOtp.canResend)
              }
            >
              {signupOtp.isSending
                ? "Sending..."
                : signupOtp.otpSent
                  ? signupOtp.canResend
                    ? "Resend OTP"
                    : `Resend in ${signupOtp.secondsLeft}s`
                  : "Send OTP"}
            </button>
            <span className="text-sm text-ink/70">
              {signupOtp.otpSent
                ? `OTP sent to ${formData.email}`
                : "We'll email you a code to verify your address."}
            </span>
          </div>
          {signupOtp.otpSent && (
            <TextInput
              label="Email OTP"
              placeholder="Enter 6-digit OTP"
              size="md"
              required
              name="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={signupOtp.otp}
              onChange={(e) => signupOtp.setOtp(e.currentTarget.value)}
              error={signupOtp.otpError}
            />
          )}
        </div>
        <div className="sm:col-span-2">
          <Checkbox
            label={
              <span className="font-medium">
                I accept the{" "}
                <span className="text-deep underline decoration-tint decoration-2 underline-offset-4">
                  terms and conditions.
                </span>
              </span>
            }
            name="acceptTerms"
            checked={formData.acceptTerms}
            onChange={handleInputChange}
            required
          />
        </div>
        <button
          type="submit"
          disabled={registerMutation.isPending || !signupOtp.isOtpReady}
          onClick={handleSubmit}
          className="btn btn-primary w-full sm:col-span-2"
        >
          Sign Up
        </button>
      </div>
    </AuthShell>
  );
}

export default PartnerSignUp;
