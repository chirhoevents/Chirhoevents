import { NextRequest, NextResponse } from 'next/server'
import { POROS_FROM } from '@/lib/poros-email'
import { prisma } from '@/lib/prisma'
import { Resend } from '@/lib/resend'
import { generateLiabilityFormPDF } from '@/lib/pdf/generate-liability-form-pdf'
import { uploadLiabilityFormPDF } from '@/lib/r2/upload-pdf'
import { generateParticipantQRCode } from '@/lib/qr-code'
import { uploadCertificate } from '@/lib/r2/upload-certificate'
import { uploadSafeEnvCert } from '@/lib/r2/upload-safe-env-cert'
import { incrementOrgStorage } from '@/lib/storage/track-storage'
import { resolveReplyTo } from '@/lib/email-reply-to'
import { sanitizeMedicalText } from '@/lib/medical-info'
import { getClergyGender } from '@/lib/clergy-roles'
import { parseCertificateDate } from '@/lib/safe-env-certificates'
import { assertParticipantSlotAvailable, GroupCapacityFullError, GROUP_CAPACITY_FULL_MESSAGE } from '@/lib/group-participant-capacity'
import { hasEventEnded, EVENT_ENDED_FORM_MESSAGE } from '@/lib/event-ended'

const resend = new Resend(process.env.RESEND_API_KEY!)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const {
      access_code,
      clergy_title,
      first_name,
      last_name,
      preferred_name,
      date_of_birth,
      age,
      email,
      phone,
      t_shirt_size,
      diocese_of_incardination,
      current_assignment,
      faculty_information,
      needs_housing,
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

    // Validate required fields
    if (!access_code || !clergy_title || !first_name || !last_name ||
        !date_of_birth || !age || !email || !phone || !t_shirt_size ||
        !diocese_of_incardination || !emergency_contact_1_name ||
        !emergency_contact_1_phone || !emergency_contact_1_relation ||
        !insurance_provider || !insurance_policy_number ||
        !signature_full_name || !signature_initials || !signature_date || !certify_accurate) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Validate age
    if (age < 18) {
      return NextResponse.json(
        { error: 'Age must be 18 or older' },
        { status: 400 }
      )
    }



    // The form doesn't ask for gender; the title implies it (Sister = female).
    const participantGender = getClergyGender('priest', clergy_title) ?? 'male'

    // Build signature data (shared by both STF- and group paths)
    const signatureData = {
      full_legal_name: signature_full_name,
      initials: signature_initials,
      date_signed: signature_date,
      sections_initialed: ['medical_consent', 'activity_waiver', 'photo_release', 'transportation'],
      ip_address: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
      user_agent: request.headers.get('user-agent') || 'unknown',
    }

    // Only set when this event's clergy form has the certificate section on
    const wantsCertUpload = !!safe_env_cert_file && !safe_env_cert_upload_later

    // Staff registration (STF- prefix)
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

      const greeting = clergy_title === 'father' ? 'Father' :
                       clergy_title === 'deacon' ? 'Deacon' :
                       clergy_title === 'mr' ? 'Mr.' :
                       clergy_title === 'most_reverend' ? 'Most Reverend' :
                       clergy_title === 'seminarian' ? 'Seminarian' :
                       clergy_title === 'sister' ? 'Sister' :
                       clergy_title === 'brother' ? 'Brother' : ''

      const staffLiabilityForm = await prisma.liabilityForm.create({
        data: {
          organizationId: staffRegistration.organizationId,
          eventId: staffRegistration.eventId,
          formType: 'clergy',
          participantType: 'priest' as any,
          participantGender: participantGender,
          participantFirstName: first_name,
          participantLastName: last_name,
          participantPreferredName: preferred_name || null,
          participantAge: age,
          dateOfBirth: date_of_birth ? new Date(date_of_birth) : null,
          participantEmail: email,
          participantPhone: phone,
          tShirtSize: t_shirt_size,
          clergyTitle: clergy_title,
          dioceseOfIncardination: diocese_of_incardination,
          currentAssignment: current_assignment || null,
          facultyInformation: faculty_information || null,
          needsHousing: needs_housing || false,
          medicalConditions: sanitizeMedicalText(medical_conditions) || null,
          medications: sanitizeMedicalText(medications) || null,
          allergies: sanitizeMedicalText(allergies) || null,
          dietaryRestrictions: sanitizeMedicalText(dietary_restrictions) || null,
          adaAccommodations: sanitizeMedicalText(ada_accommodations) || null,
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

      await prisma.staffRegistration.update({
        where: { id: staffRegistration.id },
        data: { liabilityFormId: staffLiabilityForm.id },
      })

      // Staff certs live on the staff record, as on the chaperone form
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
                liabilityFormId: staffLiabilityForm.id,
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
          console.error('[Clergy Submit] Failed to upload staff Safe Environment cert:', uploadError)
        }
      }
      const staffCertNeeded =
        (wantsCertUpload || safe_env_cert_upload_later) &&
        !staffCertUploaded &&
        !staffRegistration.safeEnvironmentCertUrl
      const staffReplyTo = resolveReplyTo(staffRegistration.event.settings, staffRegistration.event.organization)

      const pdfUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/liability/forms/${staffLiabilityForm.id}/pdf`
      await prisma.liabilityForm.update({ where: { id: staffLiabilityForm.id }, data: { pdfUrl } })

      try {
        await resend.emails.send({
          from: POROS_FROM,
          reply_to: resolveReplyTo(staffRegistration.event.settings, staffRegistration.event.organization),
          to: email,
          subject: `Form Completed - ${greeting} ${last_name}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <div style="text-align: center; padding: 20px 0; background-color: #1E3A5F;">
                <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/Poros logo.png" alt="ChiRho Events" style="max-width: 250px; height: auto;" />
              </div>
              <div style="padding: 30px 20px;">
                <h1 style="color: #1E3A5F; text-align: center;">Form Completed!</h1>
                <p>Thank you, ${greeting} ${last_name}, for completing your liability form for <strong>${staffRegistration.event.name}</strong>.</p>
                <div style="text-align: center; margin: 20px 0;">
                  <a href="${pdfUrl}" style="display: inline-block; background-color: #10B981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">Download PDF Copy</a>
                </div>
                ${staffCertUploaded ? `
                <p style="color:#10B981;font-weight:bold;">Your Safe Environment certificate has been uploaded.</p>
                ` : ''}
                ${staffCertNeeded ? `
                <div style="background-color:#FEF3C7;border-left:4px solid #F59E0B;padding:16px;border-radius:6px;margin:20px 0;">
                  <p style="margin:0 0 8px 0;color:#92400E;font-weight:bold;">Safe Environment Certificate Still Needed</p>
                  <p style="margin:0;color:#78716C;font-size:14px;">
                    Please email a copy of your Safe Environment certificate to
                    <a href="mailto:${staffReplyTo}" style="color:#1E3A5F;">${staffReplyTo}</a>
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
        console.error('[Clergy Submit] Failed to send staff confirmation email:', emailErr)
      }

      return NextResponse.json({
        success: true,
        form_id: staffLiabilityForm.id,
        pdf_url: pdfUrl,
        certificate_upload_failed: wantsCertUpload && !staffCertUploaded,
      })
    }

    // Find group registration by access code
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

    // Enforce the group's registered participant cap. Check and create happen
    // in one transaction (row-locked on the group) so that if several clergy
    // from the same group submit within milliseconds of each other, only as
    // many as there are real spots left actually get through.
    let participant
    let liabilityForm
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
            gender: participantGender,
            participantType: 'priest',
            clergyTitle: clergy_title,
            tShirtSize: t_shirt_size,
            liabilityFormCompleted: true,
            parentEmail: null, // Not applicable for clergy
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
            formType: 'clergy',
            participantType: 'priest' as any,
            participantGender: participantGender,
            participantFirstName: first_name,
            participantLastName: last_name,
            participantPreferredName: preferred_name || null,
            participantAge: age,
            dateOfBirth: date_of_birth ? new Date(date_of_birth) : null,
            participantEmail: email,
            participantPhone: phone,
            tShirtSize: t_shirt_size,
            clergyTitle: clergy_title,
            dioceseOfIncardination: diocese_of_incardination,
            currentAssignment: current_assignment || null,
            facultyInformation: faculty_information || null,
            needsHousing: needs_housing || false,
            medicalConditions: sanitizeMedicalText(medical_conditions) || null,
            medications: sanitizeMedicalText(medications) || null,
            allergies: sanitizeMedicalText(allergies) || null,
            dietaryRestrictions: sanitizeMedicalText(dietary_restrictions) || null,
            adaAccommodations: sanitizeMedicalText(ada_accommodations) || null,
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

    // Generate QR code for participant (used for check-in and medical lookup)
    try {
      const qrCode = await generateParticipantQRCode(participant.id)
      await prisma.participant.update({
        where: { id: participant.id },
        data: { qrCode },
      })
    } catch (qrError) {
      console.error('Failed to generate QR code:', qrError)
      // Continue without failing - QR code can be generated later
    }

    // Group certs are SafeEnvironmentCertificate rows on the participant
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

        await incrementOrgStorage(groupRegistration.organizationId, fileBuffer.length)

        await prisma.safeEnvironmentCertificate.create({
          data: {
            participantId: participant.id,
            liabilityFormId: liabilityForm.id,
            organizationId: groupRegistration.organizationId,
            fileUrl,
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
        console.error('[Clergy Submit] Failed to upload certificate:', uploadError)
      }
    }

    // Generate PDF URL (using API endpoint for now until R2 is set up)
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

    // Determine greeting based on clergy title
    const greeting = clergy_title === 'father' ? 'Father' :
                     clergy_title === 'deacon' ? 'Deacon' :
                     clergy_title === 'mr' ? 'Mr.' :
                     clergy_title === 'most_reverend' ? 'Most Reverend' :
                     clergy_title === 'seminarian' ? 'Seminarian' :
                     clergy_title === 'sister' ? 'Sister' :
                     clergy_title === 'brother' ? 'Brother' : ''

    const certMessage = groupCertUploaded
      ? '<p style="color: #10B981; font-weight: bold;">Your safe environment certificate has been uploaded and is pending verification.</p>'
      : wantsCertUpload || safe_env_cert_upload_later
      ? '<p style="color: #F59E0B; font-weight: bold;">Please upload your safe environment certificate through the Group Leader Portal.</p>'
      : ''

    // Send confirmation email to clergy member
    try {
      await resend.emails.send({
        from: POROS_FROM,
        reply_to: resolveReplyTo(groupRegistration.event.settings, groupRegistration.organization),
        to: email,
        subject: `✅ Form Completed - ${greeting} ${last_name}`,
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

              <h1 style="color: #1E3A5F; text-align: center;">✅ Form Completed!</h1>

              <p>Thank you, ${greeting} ${last_name}, for completing your liability form for <strong>${groupRegistration.event.name}</strong>.</p>

              ${certMessage}

              ${pdfUrl ? `
                <div style="text-align: center; margin: 20px 0;">
                  <a href="${pdfUrl}" style="display: inline-block; background-color: #10B981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
                    📥 Download PDF Copy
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
      console.error('[Clergy Submit] Failed to send confirmation email:', emailErr)
    }

    // Send notification to group leader
    const totalParticipants = groupRegistration.totalParticipants
    const formsRemaining = totalParticipants - totalFormsCompleted

    try {
      await resend.emails.send({
        from: POROS_FROM,
        reply_to: resolveReplyTo(groupRegistration.event.settings, groupRegistration.organization),
        to: groupRegistration.groupLeaderEmail,
        subject: `✅ Form Completed: ${greeting} ${last_name}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="text-align: center; padding: 20px 0; background-color: #1E3A5F;">
              <img src="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/Poros logo.png" alt="ChiRho Events" style="max-width: 250px; height: auto;" />
            </div>

            <div style="padding: 30px 20px;">
              <h1 style="color: #1E3A5F;">Form Completed</h1>

              <p><strong>${greeting} ${last_name}</strong> has completed their liability form for ${groupRegistration.event.name}.</p>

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
                You can view all forms in your <a href="https://chirhoevents.com/dashboard/group-leader" style="color: #1E3A5F; text-decoration: underline;">group leader portal</a>.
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
      console.error('[Clergy Submit] Failed to send group leader notification:', emailErr)
    }

    return NextResponse.json({
      success: true,
      form_id: liabilityForm.id,
      pdf_url: pdfUrl,
      certificate_upload_failed: wantsCertUpload && !groupCertUploaded,
    })
  } catch (error) {
    console.error('Clergy submit error:', error)
    return NextResponse.json(
      { error: 'Failed to submit form. Please try again.' },
      { status: 500 }
    )
  }
}
