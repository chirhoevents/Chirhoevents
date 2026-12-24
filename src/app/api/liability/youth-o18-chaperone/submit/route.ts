import { NextRequest, NextResponse } from 'next/server'
import { POROS_FROM } from '@/lib/poros-email'
import { prisma } from '@/lib/prisma'
import { Resend } from '@/lib/resend'
import { generateParticipantQRCode } from '@/lib/qr-code'
import { uploadCertificate } from '@/lib/r2/upload-certificate'
import { uploadSafeEnvCert } from '@/lib/r2/upload-safe-env-cert'
import { incrementOrgStorage } from '@/lib/storage/track-storage'
import { resolveReplyTo } from '@/lib/email-reply-to'
import { sanitizeMedicalText } from '@/lib/medical-info'
import { assertParticipantSlotAvailable, GroupCapacityFullError, GROUP_CAPACITY_FULL_MESSAGE } from '@/lib/group-participant-capacity'
import { hasEventEnded, EVENT_ENDED_FORM_MESSAGE } from '@/lib/event-ended'
import { parseCertificateDate } from '@/lib/safe-env-certificates'
import { certUploadUrl } from '@/lib/safe-env-cert-link'

const resend = new Resend(process.env.RESEND_API_KEY!)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const {
      access_code,
      first_name,
      last_name,
      preferred_name,
      date_of_birth,
      age,
      gender,
      email,
      phone,
      participant_type,
      t_shirt_size,
      medical_conditions,
      medications,
      allergies,
      dietary_restrictions,
      ada_accommodations,
      emergency_contact_1_name,
      emergency_contact_1_phone,
      emergency_contact_1_relation,
      emergency_contact_2_name,
      emergency_contact_2_phone,
      emergency_contact_2_relation,
      insurance_provider,
      insurance_policy_number,
      insurance_group_number,
      safe_env_cert_file,
      safe_env_cert_filename,
      safe_env_cert_program,
      safe_env_cert_completion_date,
      safe_env_cert_expiration_date,
      safe_env_cert_upload_later,
      signature_full_name,
      signature_initials,
      signature_date,
      certify_accurate,
    } = body

    // Strip "none"/"N/A"/empty placeholder text so admin views don't flag
    // these registrations as having medical info when they really don't.
    const cleanMedicalConditions = sanitizeMedicalText(medical_conditions) || null
    const cleanMedications = sanitizeMedicalText(medications) || null
    const cleanAllergies = sanitizeMedicalText(allergies) || null
    const cleanDietary = sanitizeMedicalText(dietary_restrictions) || null
    const cleanAda = sanitizeMedicalText(ada_accommodations) || null

    // Validate required fields
    if (!access_code || !first_name || !last_name || !date_of_birth || !age || !gender ||
        !email || !phone || !participant_type || !t_shirt_size ||
        !emergency_contact_1_name || !emergency_contact_1_phone ||
        !emergency_contact_1_relation || !insurance_provider ||
        !insurance_policy_number || !signature_full_name ||
        !signature_initials || !signature_date || !certify_accurate) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Validate age
    if (age < 18) {
      return NextResponse.json(
        { error: 'Age must be 18 or older for this form type' },
        { status: 400 }
      )
    }

    // Validate participant type
    if (participant_type !== 'youth_o18' && participant_type !== 'chaperone') {
      return NextResponse.json(
        { error: 'Invalid participant type' },
        { status: 400 }
      )
    }

    // Build signature data
    const signatureData = {
      full_legal_name: signature_full_name,
      initials: signature_initials,
      date_signed: signature_date,
      sections_initialed: ['medical_consent', 'activity_waiver', 'photo_release', 'transportation'],
      ip_address: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
      user_agent: request.headers.get('user-agent') || 'unknown',
    }

    const wantsCertUpload = !!safe_env_cert_file && !safe_env_cert_upload_later

    let liabilityForm
    let eventName: string
    let contactEmail: string
    let isIndividual = false

    // Check if this is a staff registration code (starts with "STF-")
    if (access_code.startsWith('STF-')) {
      const staffRegistration = await prisma.staffRegistration.findUnique({
        where: { porosAccessCode: access_code },
        include: { event: { include: { organization: true, settings: true } } },
      })

      if (!staffRegistration) {
        return NextResponse.json({ error: 'Invalid access code' }, { status: 404 })
      }

      if (hasEventEnded(staffRegistration.event)) {
        return NextResponse.json({ error: EVENT_ENDED_FORM_MESSAGE }, { status: 410 })
      }

      if (staffRegistration.liabilityFormId) {
        return NextResponse.json({ error: 'Liability form already completed' }, { status: 400 })
      }

      eventName = staffRegistration.event.name
      contactEmail = staffRegistration.email

      liabilityForm = await prisma.liabilityForm.create({
        data: {
          organizationId: staffRegistration.organizationId,
          eventId: staffRegistration.eventId,
          formType: 'youth_o18_chaperone',
          participantType: participant_type,
          participantFirstName: first_name,
          participantLastName: last_name,
          participantPreferredName: preferred_name || null,
          participantAge: age,
          participantGender: gender,
          dateOfBirth: date_of_birth ? new Date(date_of_birth) : null,
          participantEmail: email,
          participantPhone: phone,
          tShirtSize: t_shirt_size,
          medicalConditions: cleanMedicalConditions,
          medications: cleanMedications,
          allergies: cleanAllergies,
          dietaryRestrictions: cleanDietary,
          adaAccommodations: cleanAda,
          emergencyContact1Name: emergency_contact_1_name,
          emergencyContact1Phone: emergency_contact_1_phone,
          emergencyContact1Relation: emergency_contact_1_relation,
          emergencyContact2Name: emergency_contact_2_name || null,
          emergencyContact2Phone: emergency_contact_2_phone || null,
          emergencyContact2Relation: emergency_contact_2_relation || null,
          insuranceProvider: insurance_provider,
          insurancePolicyNumber: insurance_policy_number,
          insuranceGroupNumber: insurance_group_number || null,
          signatureData: signatureData,
          completed: true,
          completedByEmail: email,
          completedAt: new Date(),
        },
        include: { event: true },
      })

      // Link the form back to the staff registration
      await prisma.staffRegistration.update({
        where: { id: staffRegistration.id },
        data: { liabilityFormId: liabilityForm.id },
      })

      // Staff certs live on the staff record (SafeEnvironmentCertificate rows
      // require a group participant) — the same place admins upload them.
      let staffCertUploaded = false
      if (wantsCertUpload) {
        try {
          const base64Data = safe_env_cert_file.replace(/^data:[^;]+;base64,/, '')
          const fileBuffer = Buffer.from(base64Data, 'base64')

          const certUrl = await uploadSafeEnvCert(
            fileBuffer,
            safe_env_cert_filename || 'certificate.pdf',
            'staff',
            staffRegistration.id,
            staffRegistration.organizationId
          )

          await incrementOrgStorage(staffRegistration.organizationId, fileBuffer.length)

          await prisma.$transaction([
            prisma.staffRegistration.update({
              where: { id: staffRegistration.id },
              data: {
                safeEnvironmentCertUrl: certUrl,
                safeEnvironmentCertUploadedAt: new Date(),
              },
            }),
            prisma.safeEnvironmentCertificate.create({
              data: {
                staffRegistrationId: staffRegistration.id,
                liabilityFormId: liabilityForm.id,
                organizationId: staffRegistration.organizationId,
                fileUrl: certUrl,
                originalFilename: safe_env_cert_filename,
                fileSizeBytes: BigInt(fileBuffer.length),
                programName: safe_env_cert_program,
                completionDate: parseCertificateDate(safe_env_cert_completion_date),
                expirationDate: parseCertificateDate(safe_env_cert_expiration_date),
                status: 'pending',
              },
            }),
          ])
          staffCertUploaded = true
        } catch (uploadError) {
          console.error('[O18/Chaperone Submit] Failed to upload staff Safe Environment cert:', uploadError)
        }
      }

      const pdfUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/liability/forms/${liabilityForm.id}/pdf`
      await prisma.liabilityForm.update({
        where: { id: liabilityForm.id },
        data: { pdfUrl },
      })

      try {
        await resend.emails.send({
          from: POROS_FROM,
          reply_to: resolveReplyTo(staffRegistration.event.settings, staffRegistration.event.organization),
          to: email,
          subject: `Liability Form Completed - ${first_name} ${last_name}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="text-align: center; padding: 20px 0; background-color: #1E3A5F;">
                <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/Poros logo.png" alt="ChiRho Events" style="max-width: 250px; height: auto;" />
              </div>
              <div style="padding: 30px 20px;">
                <h1 style="color: #1E3A5F; text-align: center;">Liability Form Completed!</h1>
                <p>Thank you for completing your liability form for <strong>${eventName}</strong>.</p>
                <div style="text-align: center; margin: 20px 0;">
                  <a href="${pdfUrl}" style="display: inline-block; background-color: #10B981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Download PDF Copy
                  </a>
                </div>
                ${staffCertUploaded ? `
                <p style="color:#10B981;font-weight:bold;">Your Safe Environment certificate has been uploaded.</p>
                ` : ''}
                ${!staffCertUploaded && !staffRegistration.safeEnvironmentCertUrl ? `
                <div style="background-color:#FEF3C7;border-left:4px solid #F59E0B;padding:16px;border-radius:6px;margin:20px 0;">
                  <p style="margin:0 0 8px 0;color:#92400E;font-weight:bold;">Safe Environment Certificate Still Needed</p>
                  <p style="margin:0;color:#78716C;font-size:14px;">
                    Please <a href="${certUploadUrl(access_code)}" style="color:#1E3A5F;">upload your certificate</a>, or email a copy to
                    <a href="mailto:${resolveReplyTo(staffRegistration.event.settings, staffRegistration.event.organization)}" style="color:#1E3A5F;">${resolveReplyTo(staffRegistration.event.settings, staffRegistration.event.organization)}</a>
                    and the organization will upload it to your record.
                  </p>
                </div>
                ` : ''}
                <p style="margin-top: 30px;">Pax Christi,<br><strong>ChiRho Events Team</strong></p>
              </div>
            </div>
          `,
        })
      } catch (emailErr) {
        console.error('[O18/Chaperone Submit] Failed to send staff confirmation email:', emailErr)
      }

      return NextResponse.json({
        success: true,
        form_id: liabilityForm.id,
        pdf_url: pdfUrl,
        certificate_upload_failed: wantsCertUpload && !staffCertUploaded,
      })
    }

    // Check if this is a vendor Poros code (starts with "VNDPOR-")
    if (access_code.startsWith('VNDPOR-')) {
      const vendorRegistration = await prisma.vendorRegistration.findUnique({
        where: { porosAccessCode: access_code },
        include: { event: { include: { organization: true, settings: true } } },
      })

      if (!vendorRegistration) {
        return NextResponse.json({ error: 'Invalid access code' }, { status: 404 })
      }

      if (hasEventEnded(vendorRegistration.event)) {
        return NextResponse.json({ error: EVENT_ENDED_FORM_MESSAGE }, { status: 410 })
      }

      if (vendorRegistration.liabilityFormId) {
        return NextResponse.json({ error: 'Liability form already completed' }, { status: 400 })
      }

      eventName = vendorRegistration.event.name
      contactEmail = vendorRegistration.email

      liabilityForm = await prisma.liabilityForm.create({
        data: {
          organizationId: vendorRegistration.organizationId,
          eventId: vendorRegistration.eventId,
          formType: 'youth_o18_chaperone',
          participantType: participant_type,
          participantFirstName: first_name,
          participantLastName: last_name,
          participantPreferredName: preferred_name || null,
          participantAge: age,
          participantGender: gender,
          dateOfBirth: date_of_birth ? new Date(date_of_birth) : null,
          participantEmail: email,
          participantPhone: phone,
          tShirtSize: t_shirt_size,
          medicalConditions: cleanMedicalConditions,
          medications: cleanMedications,
          allergies: cleanAllergies,
          dietaryRestrictions: cleanDietary,
          adaAccommodations: cleanAda,
          emergencyContact1Name: emergency_contact_1_name,
          emergencyContact1Phone: emergency_contact_1_phone,
          emergencyContact1Relation: emergency_contact_1_relation,
          emergencyContact2Name: emergency_contact_2_name || null,
          emergencyContact2Phone: emergency_contact_2_phone || null,
          emergencyContact2Relation: emergency_contact_2_relation || null,
          insuranceProvider: insurance_provider,
          insurancePolicyNumber: insurance_policy_number,
          insuranceGroupNumber: insurance_group_number || null,
          signatureData: signatureData,
          completed: true,
          completedByEmail: email,
          completedAt: new Date(),
        },
        include: { event: true },
      })

      await prisma.vendorRegistration.update({
        where: { id: vendorRegistration.id },
        data: { liabilityFormId: liabilityForm.id },
      })

      // Vendor certs live on the vendor record, like staff certs do on theirs.
      let vendorCertUploaded = false
      if (wantsCertUpload) {
        try {
          const base64Data = safe_env_cert_file.replace(/^data:[^;]+;base64,/, '')
          const fileBuffer = Buffer.from(base64Data, 'base64')

          const certUrl = await uploadSafeEnvCert(
            fileBuffer,
            safe_env_cert_filename || 'certificate.pdf',
            'vendor',
            vendorRegistration.id,
            vendorRegistration.organizationId
          )

          await incrementOrgStorage(vendorRegistration.organizationId, fileBuffer.length)

          await prisma.$transaction([
            prisma.vendorRegistration.update({
              where: { id: vendorRegistration.id },
              data: {
                safeEnvironmentCertUrl: certUrl,
                safeEnvironmentCertUploadedAt: new Date(),
              },
            }),
            prisma.safeEnvironmentCertificate.create({
              data: {
                vendorRegistrationId: vendorRegistration.id,
                liabilityFormId: liabilityForm.id,
                organizationId: vendorRegistration.organizationId,
                fileUrl: certUrl,
                originalFilename: safe_env_cert_filename,
                fileSizeBytes: BigInt(fileBuffer.length),
                programName: safe_env_cert_program,
                completionDate: parseCertificateDate(safe_env_cert_completion_date),
                expirationDate: parseCertificateDate(safe_env_cert_expiration_date),
                status: 'pending',
              },
            }),
          ])
          vendorCertUploaded = true
        } catch (uploadError) {
          console.error('[O18/Chaperone Submit] Failed to upload vendor Safe Environment cert:', uploadError)
        }
      }

      const pdfUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/liability/forms/${liabilityForm.id}/pdf`
      await prisma.liabilityForm.update({
        where: { id: liabilityForm.id },
        data: { pdfUrl },
      })

      try {
        await resend.emails.send({
          from: POROS_FROM,
          reply_to: resolveReplyTo(vendorRegistration.event.settings, vendorRegistration.event.organization),
          to: email,
          subject: `Liability Form Completed - ${vendorRegistration.businessName}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="text-align: center; padding: 20px 0; background-color: #1E3A5F;">
                <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/Poros logo.png" alt="ChiRho Events" style="max-width: 250px; height: auto;" />
              </div>
              <div style="padding: 30px 20px;">
                <h1 style="color: #1E3A5F; text-align: center;">Liability Form Completed!</h1>
                <p>Thank you for completing your liability form for <strong>${eventName}</strong>.</p>
                <div style="text-align: center; margin: 20px 0;">
                  <a href="${pdfUrl}" style="display: inline-block; background-color: #10B981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Download PDF Copy
                  </a>
                </div>
                ${vendorCertUploaded ? `
                <p style="color:#10B981;font-weight:bold;">Your Safe Environment certificate has been uploaded.</p>
                ` : ''}
                ${!vendorCertUploaded && !vendorRegistration.safeEnvironmentCertUrl ? `
                <div style="background-color:#FEF3C7;border-left:4px solid #F59E0B;padding:16px;border-radius:6px;margin:20px 0;">
                  <p style="margin:0 0 8px 0;color:#92400E;font-weight:bold;">Safe Environment Certificate Still Needed</p>
                  <p style="margin:0;color:#78716C;font-size:14px;">
                    Please <a href="${certUploadUrl(access_code)}" style="color:#1E3A5F;">upload your certificate</a>, or email a copy to
                    <a href="mailto:${resolveReplyTo(vendorRegistration.event.settings, vendorRegistration.event.organization)}" style="color:#1E3A5F;">${resolveReplyTo(vendorRegistration.event.settings, vendorRegistration.event.organization)}</a>
                    and the organization will upload it to your record.
                  </p>
                </div>
                ` : ''}
                <p style="margin-top: 30px;">Pax Christi,<br><strong>ChiRho Events Team</strong></p>
              </div>
            </div>
          `,
        })
      } catch (emailErr) {
        console.error('[O18/Chaperone Submit] Failed to send vendor confirmation email:', emailErr)
      }

      return NextResponse.json({
        success: true,
        form_id: liabilityForm.id,
        pdf_url: pdfUrl,
        certificate_upload_failed: wantsCertUpload && !vendorCertUploaded,
      })
    }

    // Check if this is an individual registration code (starts with "IND-")
    if (access_code.startsWith('IND-')) {
      isIndividual = true

      // Find individual registration by confirmation code
      const individualRegistration = await prisma.individualRegistration.findUnique({
        where: { confirmationCode: access_code },
        include: {
          event: { include: { settings: true } },
          organization: true,
          liabilityForms: true,
        },
      })

      if (!individualRegistration) {
        return NextResponse.json(
          { error: 'Invalid access code' },
          { status: 404 }
        )
      }

      if (hasEventEnded(individualRegistration.event)) {
        return NextResponse.json({ error: EVENT_ENDED_FORM_MESSAGE }, { status: 410 })
      }

      eventName = individualRegistration.event.name
      contactEmail = individualRegistration.email

      // Check if a liability form already exists for this individual
      const existingForm = individualRegistration.liabilityForms[0]

      if (existingForm) {
        // Update the existing form with all the data
        liabilityForm = await prisma.liabilityForm.update({
          where: { id: existingForm.id },
          data: {
            formType: 'youth_o18_chaperone',
            participantType: participant_type,
            participantFirstName: first_name,
            participantLastName: last_name,
            participantPreferredName: preferred_name || null,
            participantAge: age,
            participantGender: gender,
            dateOfBirth: date_of_birth ? new Date(date_of_birth) : null,
            participantEmail: email,
            participantPhone: phone,
            tShirtSize: t_shirt_size,
            medicalConditions: cleanMedicalConditions,
            medications: cleanMedications,
            allergies: cleanAllergies,
            dietaryRestrictions: cleanDietary,
            adaAccommodations: cleanAda,
            emergencyContact1Name: emergency_contact_1_name,
            emergencyContact1Phone: emergency_contact_1_phone,
            emergencyContact1Relation: emergency_contact_1_relation,
            emergencyContact2Name: emergency_contact_2_name || null,
            emergencyContact2Phone: emergency_contact_2_phone || null,
            emergencyContact2Relation: emergency_contact_2_relation || null,
            insuranceProvider: insurance_provider,
            insurancePolicyNumber: insurance_policy_number,
            insuranceGroupNumber: insurance_group_number || null,
            signatureData: signatureData,
            completed: true,
            completedByEmail: email,
            completedAt: new Date(),
          },
          include: {
            event: true,
          },
        })
      } else {
        // Create new liability form for individual
        liabilityForm = await prisma.liabilityForm.create({
          data: {
            organizationId: individualRegistration.organizationId,
            eventId: individualRegistration.eventId,
            individualRegistrationId: individualRegistration.id,
            formType: 'youth_o18_chaperone',
            participantType: participant_type,
            participantFirstName: first_name,
            participantLastName: last_name,
            participantPreferredName: preferred_name || null,
            participantAge: age,
            participantGender: gender,
            dateOfBirth: date_of_birth ? new Date(date_of_birth) : null,
            participantEmail: email,
            participantPhone: phone,
            tShirtSize: t_shirt_size,
            medicalConditions: cleanMedicalConditions,
            medications: cleanMedications,
            allergies: cleanAllergies,
            dietaryRestrictions: cleanDietary,
            adaAccommodations: cleanAda,
            emergencyContact1Name: emergency_contact_1_name,
            emergencyContact1Phone: emergency_contact_1_phone,
            emergencyContact1Relation: emergency_contact_1_relation,
            emergencyContact2Name: emergency_contact_2_name || null,
            emergencyContact2Phone: emergency_contact_2_phone || null,
            emergencyContact2Relation: emergency_contact_2_relation || null,
            insuranceProvider: insurance_provider,
            insurancePolicyNumber: insurance_policy_number,
            insuranceGroupNumber: insurance_group_number || null,
            signatureData: signatureData,
            completed: true,
            completedByEmail: email,
            completedAt: new Date(),
          },
          include: {
            event: true,
          },
        })
      }

      // Individuals have no Participant row, so the cert lives on their
      // registration, like staff and vendor certs do on theirs.
      let individualCertUploaded = false
      if (wantsCertUpload) {
        try {
          const base64Data = safe_env_cert_file.replace(/^data:[^;]+;base64,/, '')
          const fileBuffer = Buffer.from(base64Data, 'base64')

          const certUrl = await uploadSafeEnvCert(
            fileBuffer,
            safe_env_cert_filename || 'certificate.pdf',
            'individual',
            individualRegistration.id,
            individualRegistration.organizationId
          )

          await incrementOrgStorage(individualRegistration.organizationId, fileBuffer.length)

          await prisma.individualRegistration.update({
            where: { id: individualRegistration.id },
            data: {
              safeEnvironmentCertUrl: certUrl,
              safeEnvironmentCertUploadedAt: new Date(),
            },
          })
          individualCertUploaded = true
        } catch (uploadError) {
          console.error('[O18/Chaperone Submit] Failed to upload individual Safe Environment cert:', uploadError)
        }
      }
      const individualCertOnFile = individualCertUploaded || !!individualRegistration.safeEnvironmentCertUrl

      // Generate PDF URL
      const pdfUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/liability/forms/${liabilityForm.id}/pdf`

      // Update form with PDF URL
      await prisma.liabilityForm.update({
        where: { id: liabilityForm.id },
        data: { pdfUrl },
      })

      // Send confirmation email to individual
      try {
        await resend.emails.send({
          from: POROS_FROM,
          reply_to: resolveReplyTo(individualRegistration.event.settings, individualRegistration.organization),
          to: email,
          subject: `Liability Form Completed - ${first_name} ${last_name}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="text-align: center; padding: 20px 0; background-color: #1E3A5F;">
                <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/Poros logo.png" alt="ChiRho Events" style="max-width: 250px; height: auto;" />
              </div>

              <div style="padding: 30px 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                  <div style="display: inline-block; width: 60px; height: 60px; background-color: #10B981; border-radius: 50%; padding: 15px;">
                    <svg style="width: 30px; height: 30px; color: white;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                    </svg>
                  </div>
                </div>

                <h1 style="color: #1E3A5F; text-align: center;">Liability Form Completed!</h1>

                <p>Thank you for completing your liability form for <strong>${eventName}</strong>.</p>

                <div style="text-align: center; margin: 20px 0;">
                  <a href="${pdfUrl}" style="display: inline-block; background-color: #10B981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Download PDF Copy
                  </a>
                </div>

                ${individualCertUploaded ? `
                <p style="color:#10B981;font-weight:bold;">Your Safe Environment certificate has been uploaded.</p>
                ` : ''}

                ${!individualCertOnFile && (participant_type === 'chaperone' || wantsCertUpload) ? `
                <div style="background-color:#FEF3C7;border-left:4px solid #F59E0B;padding:16px;border-radius:6px;margin:20px 0;">
                  <p style="margin:0 0 8px 0;color:#92400E;font-weight:bold;">Safe Environment Certificate Still Needed</p>
                  <p style="margin:0;color:#78716C;font-size:14px;">
                    Please email a copy of your Safe Environment certificate to
                    <a href="mailto:${resolveReplyTo(individualRegistration.event.settings, individualRegistration.organization)}" style="color:#1E3A5F;">${resolveReplyTo(individualRegistration.event.settings, individualRegistration.organization)}</a>
                    and the organization will upload it to your record.
                  </p>
                </div>
                ` : ''}

                <p style="margin-top: 30px;">Pax Christi,<br><strong>ChiRho Events Team</strong></p>

                <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

                <p style="color: #666; font-size: 12px; text-align: center;">
                  © ${new Date().getFullYear()} ChiRho Events. All rights reserved.
                </p>
              </div>
            </div>
          `,
        })
      } catch (emailErr) {
        console.error('[O18/Chaperone Submit] Failed to send individual confirmation email:', emailErr)
      }

      return NextResponse.json({
        success: true,
        form_id: liabilityForm.id,
        pdf_url: pdfUrl,
        certificate_upload_failed: wantsCertUpload && !individualCertUploaded,
      })
    }

    // Original group registration flow
    const groupRegistration = await prisma.groupRegistration.findUnique({
      where: { accessCode: access_code },
      include: { event: { include: { settings: true } }, organization: true },
    })

    if (!groupRegistration) {
      return NextResponse.json(
        { error: 'Invalid access code' },
        { status: 404 }
      )
    }

    if (hasEventEnded(groupRegistration.event)) {
      return NextResponse.json({ error: EVENT_ENDED_FORM_MESSAGE }, { status: 410 })
    }

    eventName = groupRegistration.event.name
    contactEmail = groupRegistration.groupLeaderEmail

    // Enforce the group's registered participant cap. This form creates the
    // Participant immediately (there's no separate "pending" stage for
    // chaperones/18+ youth the way there is for u18 forms), so this is the
    // one place a new slot for this form type gets claimed. Capacity check and
    // create happen in one transaction (row-locked on the group) so that if
    // several people from the same group submit within milliseconds of each
    // other, only as many as there are real spots left actually get through.
    let participant
    try {
      const result = await prisma.$transaction(async (tx) => {
        await assertParticipantSlotAvailable(tx, groupRegistration.id)
        const created = await tx.participant.create({
          data: {
            groupRegistrationId: groupRegistration.id,
            organizationId: groupRegistration.organizationId,
            firstName: first_name,
            lastName: last_name,
            preferredName: preferred_name || null,
            email: email,
            age: age,
            gender: gender,
            participantType: participant_type,
            tShirtSize: t_shirt_size,
            liabilityFormCompleted: true,
            parentEmail: null,
          },
        })
        // Created in the same transaction as the Participant: if the form
        // insert fails, the Participant rolls back too. Previously a failed
        // form insert left a "Complete" participant with no form behind;
        // the person resubmitted and the group leader saw duplicates with
        // no view/delete actions.
        const form = await tx.liabilityForm.create({
          data: {
            organizationId: groupRegistration.organizationId,
            eventId: groupRegistration.eventId,
            groupRegistrationId: groupRegistration.id,
            participantId: created.id,
            formType: 'youth_o18_chaperone',
            participantType: participant_type,
            participantFirstName: first_name,
            participantLastName: last_name,
            participantPreferredName: preferred_name || null,
            participantAge: age,
            participantGender: gender,
            dateOfBirth: date_of_birth ? new Date(date_of_birth) : null,
            participantEmail: email,
            participantPhone: phone,
            tShirtSize: t_shirt_size,
            medicalConditions: cleanMedicalConditions,
            medications: cleanMedications,
            allergies: cleanAllergies,
            dietaryRestrictions: cleanDietary,
            adaAccommodations: cleanAda,
            emergencyContact1Name: emergency_contact_1_name,
            emergencyContact1Phone: emergency_contact_1_phone,
            emergencyContact1Relation: emergency_contact_1_relation,
            emergencyContact2Name: emergency_contact_2_name || null,
            emergencyContact2Phone: emergency_contact_2_phone || null,
            emergencyContact2Relation: emergency_contact_2_relation || null,
            insuranceProvider: insurance_provider,
            insurancePolicyNumber: insurance_policy_number,
            insuranceGroupNumber: insurance_group_number || null,
            signatureData: signatureData,
            completed: true,
            completedByEmail: email,
            completedAt: new Date(),
          },
          include: {
            event: true,
          },
        })
        return { participant: created, liabilityForm: form }
      })
      participant = result.participant
      liabilityForm = result.liabilityForm
    } catch (err) {
      if (err instanceof GroupCapacityFullError) {
        return NextResponse.json({ error: GROUP_CAPACITY_FULL_MESSAGE }, { status: 409 })
      }
      throw err
    }

    // Generate QR code for participant
    try {
      const qrCode = await generateParticipantQRCode(participant.id)
      await prisma.participant.update({
        where: { id: participant.id },
        data: { qrCode },
      })
    } catch (qrError) {
      console.error('Failed to generate QR code:', qrError)
    }

    // Save the safe environment certificate if one was attached
    let groupCertUploaded = false
    if (wantsCertUpload) {
      try {
        const base64Data = safe_env_cert_file.replace(/^data:[^;]+;base64,/, '')
        const fileBuffer = Buffer.from(base64Data, 'base64')

        const fileUrl = await uploadCertificate(
          fileBuffer,
          safe_env_cert_filename || 'certificate.pdf',
          participant.id,
          groupRegistration.organizationId,
          groupRegistration.eventId
        )

        // Track storage usage
        await incrementOrgStorage(groupRegistration.organizationId, fileBuffer.length)

        await prisma.safeEnvironmentCertificate.create({
          data: {
            participantId: participant.id,
            liabilityFormId: liabilityForm.id,
            organizationId: groupRegistration.organizationId,
            fileUrl: fileUrl,
            originalFilename: safe_env_cert_filename,
            fileSizeBytes: BigInt(fileBuffer.length),
            programName: safe_env_cert_program,
            completionDate: safe_env_cert_completion_date ? new Date(safe_env_cert_completion_date) : null,
            expirationDate: safe_env_cert_expiration_date ? new Date(safe_env_cert_expiration_date) : null,
            status: 'pending',
          },
        })
        groupCertUploaded = true
      } catch (uploadError) {
        console.error('Failed to upload certificate to R2:', uploadError)
      }
    }

    // Generate PDF URL
    const pdfUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/liability/forms/${liabilityForm.id}/pdf`

    // Update form with PDF URL
    await prisma.liabilityForm.update({
      where: { id: liabilityForm.id },
      data: { pdfUrl },
    })

    // Count total forms for progress tracking
    const totalFormsCompleted = await prisma.liabilityForm.count({
      where: {
        groupRegistrationId: groupRegistration.id,
        completed: true,
      },
    })

    // Send confirmation email to participant
    const certUploadedMessage = groupCertUploaded
      ? '<p style="color: #10B981; font-weight: bold;">Your safe environment certificate has been uploaded and is pending verification.</p>'
      : wantsCertUpload || (participant_type === 'chaperone' && safe_env_cert_upload_later)
      ? '<p style="color: #F59E0B; font-weight: bold;">Please upload your safe environment certificate through the Group Leader Portal.</p>'
      : ''

    try {
      await resend.emails.send({
        from: POROS_FROM,
        reply_to: resolveReplyTo(groupRegistration.event.settings, groupRegistration.organization),
        to: email,
        subject: `Form Completed - ${first_name} ${last_name}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="text-align: center; padding: 20px 0; background-color: #1E3A5F;">
              <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/Poros logo.png" alt="ChiRho Events" style="max-width: 250px; height: auto;" />
            </div>

            <div style="padding: 30px 20px;">
              <div style="text-align: center; margin-bottom: 30px;">
                <div style="display: inline-block; width: 60px; height: 60px; background-color: #10B981; border-radius: 50%; padding: 15px;">
                  <svg style="width: 30px; height: 30px; color: white;" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </div>
              </div>

              <h1 style="color: #1E3A5F; text-align: center;">Form Completed!</h1>

              <p>Thank you for completing your liability form for <strong>${groupRegistration.event.name}</strong>.</p>

              ${certUploadedMessage}

              ${pdfUrl ? `
                <div style="text-align: center; margin: 20px 0;">
                  <a href="${pdfUrl}" style="display: inline-block; background-color: #10B981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                    Download PDF Copy
                  </a>
                </div>
              ` : ''}

              <p style="font-size: 14px; color: #666;">
                A copy has been sent to your group leader at ${groupRegistration.groupLeaderEmail}.
              </p>

              <p style="margin-top: 30px;">Pax Christi,<br><strong>ChiRho Events Team</strong></p>

              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

              <p style="color: #666; font-size: 12px; text-align: center;">
                © ${new Date().getFullYear()} ChiRho Events. All rights reserved.
              </p>
            </div>
          </div>
        `,
      })
    } catch (emailErr) {
      console.error('[O18/Chaperone Submit] Failed to send participant confirmation email:', emailErr)
    }

    // Send notification to group leader
    const totalParticipants = groupRegistration.totalParticipants
    const formsRemaining = totalParticipants - totalFormsCompleted

    try {
      await resend.emails.send({
        from: POROS_FROM,
        reply_to: resolveReplyTo(groupRegistration.event.settings, groupRegistration.organization),
        to: groupRegistration.groupLeaderEmail,
        subject: `Form Completed: ${first_name} ${last_name}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="text-align: center; padding: 20px 0; background-color: #1E3A5F;">
              <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/Poros logo.png" alt="ChiRho Events" style="max-width: 250px; height: auto;" />
            </div>

            <div style="padding: 30px 20px;">
              <h1 style="color: #1E3A5F;">Form Completed</h1>

              <p><strong>${first_name} ${last_name}</strong> (${participant_type === 'youth_o18' ? 'Youth 18+' : 'Chaperone'}) has completed their liability form for ${groupRegistration.event.name}.</p>

              <div style="background-color: #EFF6FF; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #1E3A5F;">Progress:</h3>
                <p style="font-size: 18px; margin: 10px 0;">
                  <strong style="color: #10B981;">Forms completed: ${totalFormsCompleted}/${totalParticipants}</strong>
                </p>
                <p style="font-size: 16px; margin: 10px 0;">
                  Forms remaining: ${formsRemaining}
                </p>
              </div>

              <p style="font-size: 14px; color: #666;">
                You can view all forms in your group leader portal.
              </p>

              <p style="margin-top: 30px;">Pax Christi,<br><strong>ChiRho Events Team</strong></p>

              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">

              <p style="color: #666; font-size: 12px; text-align: center;">
                © ${new Date().getFullYear()} ChiRho Events. All rights reserved.
              </p>
            </div>
          </div>
        `,
      })
    } catch (emailErr) {
      console.error('[O18/Chaperone Submit] Failed to send group leader notification:', emailErr)
    }

    return NextResponse.json({
      success: true,
      form_id: liabilityForm.id,
      pdf_url: pdfUrl,
      certificate_upload_failed: wantsCertUpload && !groupCertUploaded,
    })
  } catch (error) {
    console.error('Youth O18/Chaperone submit error:', error)
    return NextResponse.json(
      { error: 'Failed to submit form. Please try again.' },
      { status: 500 }
    )
  }
}
