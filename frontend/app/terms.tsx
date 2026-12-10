import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const colors = {
  primary: '#FF6A00',
  background: '#F7F7F7',
  paper: '#FFFFFF',
  text: '#1A1A1A',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
};

export default function TermsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Terms of Service</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.lastUpdated}>Last Updated: December 2026</Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Marketplace role</Text>
          <Text style={styles.paragraph}>MiPropertyGuru provides technology to connect Clients with independent Contractors. It does not perform, supervise, employ, or supply construction or home services. The service contract is directly between Client and Contractor; platform payment facilitation does not make MiPropertyGuru a party to that contract.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>2. Independent contractors</Text>
          <Text style={styles.paragraph}>Contractors control their work, methods, personnel, pricing and safety, subject to applicable law and platform rules. They are responsible for workmanship, subcontractors, taxes, permits, inspections, qualifications, legal compliance and damage or injury attributable to their acts or omissions.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>3. Licences and insurance</Text>
          <Text style={styles.paragraph}>Contractors must hold and maintain all legally required business and trade licences, certifications, permits, insurance and workers compensation coverage, and appropriate liability insurance for their services. They must provide accurate evidence on request, notify us promptly of expiry, suspension or cancellation, and cease offering work they are not authorized to perform. In Ontario, regulated electrical contracting requires a valid ECRA/ESA electrical contractor licence unless a lawful exemption applies. Clients should independently confirm credentials and coverage before hiring.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>4. Verification and listings</Text>
          <Text style={styles.paragraph}>Documents, ratings, location and profile information may be supplied by users. A document on file is not independent verification. Any verification label describes only the specific check actually performed and is not a guarantee of competence, ongoing validity, safety or workmanship. We may request evidence, investigate reports, restrict listings or suspend accounts. Nothing limits obligations imposed by law.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>5. Client responsibilities</Text>
          <Text style={styles.paragraph}>Clients must provide accurate job details, disclose known hazards, arrange lawful access, agree scope and pricing with Contractors, and review required credentials, permits and insurance. Clients must pay amounts lawfully due and must not request unlawful or unsafe work.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>6. Payments and fees</Text>
          <Text style={styles.paragraph}>Where available, payments are facilitated through a third-party payment provider. Applicable platform fees, taxes and total charges will be disclosed before commitment. Contractors authorize deduction of disclosed fees from payouts where applicable. Payment authorization, processing, release and payout are subject to provider terms, applicable law and the disclosed transaction terms. MiPropertyGuru does not represent that funds are held in escrow or insured. Payment facilitation does not guarantee work quality.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>7. Milestones and statutory holdbacks</Text>
          <Text style={styles.paragraph}>Where milestone payments are offered, parties must agree scope, price and completion criteria before work. Release, withholding and timing of funds are subject to applicable law, payment provider capabilities and agreed terms. Mandatory construction holdbacks, prompt payment, lien and adjudication rights take precedence over platform confirmation or release rules. Parties remain responsible for their statutory obligations.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>8. Cancellations, refunds and disputes</Text>
          <Text style={styles.paragraph}>Parties should document changes, cancellations and completion. Platform support may facilitate communication and payment dispute review but does not adjudicate construction liability or waive legal remedies. Refunds, cancellations, chargebacks and payout adjustments are subject to disclosed policies, payment provider rules and mandatory law. We may restrict transactions or payouts where lawfully permitted for fraud, disputes or compliance. Statutory consumer rights remain unaffected.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>9. Workmanship and damage</Text>
          <Text style={styles.paragraph}>Contractors are responsible for their contractual and statutory warranties, defects, remediation and losses for which they are legally liable. Clients should contact the Contractor and relevant insurer regarding damage. MiPropertyGuru does not provide a workmanship warranty or insurance for users and does not promise compensation for contractor-caused loss.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>10. Urgent requests and location</Text>
          <Text style={styles.paragraph}>Urgent service requests are not public emergency dispatch. Availability, map positions, estimates and arrival times may be inaccurate or delayed and are not guaranteed. For immediate threats to life, fire, suspected gas leaks or other dangerous situations, move to safety and contact 911 or the appropriate emergency utility. Do not rely on the app for emergency response.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>11. Safety and prohibited conduct</Text>
          <Text style={styles.paragraph}>Users must not engage in fraud, harassment, discrimination, unsafe or illegal work, impersonation or misuse of personal information. Contractors must stop unsafe work and report hazards as appropriate. We may remove content or suspend access for safety, fraud or compliance reasons.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>12. Limitation of liability</Text>
          <Text style={styles.paragraph}>To the extent permitted by applicable law, MiPropertyGuru is not responsible for independent Contractors' acts or omissions, workmanship, property damage, injury, delays or disputes arising from their services. The platform is provided as available without guarantees except as required by law. Nothing excludes liability or remedies that cannot lawfully be excluded, including mandatory consumer protections or liability for our own conduct where applicable.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>13. Indemnification</Text>
          <Text style={styles.paragraph}>To the extent permitted by law, Contractors agree to indemnify MiPropertyGuru against third-party claims and reasonable defence costs arising from their negligent or unlawful services, breach of these terms or misrepresentation, except to the extent attributable to MiPropertyGuru or otherwise prohibited by law. Other users remain responsible for their own unlawful conduct.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>14. Accounts and privacy</Text>
          <Text style={styles.paragraph}>Users must protect credentials and provide accurate information. Personal information and location data are handled under the Privacy Policy and applicable law. Users must not misuse another user's information. We may suspend or terminate access for legitimate safety, security or compliance reasons, subject to applicable rights and outstanding payment obligations.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>15. Governing law and rights</Text>
          <Text style={styles.paragraph}>Ontario law and applicable Canadian federal law govern, subject to mandatory protections in the user's jurisdiction. Nothing prevents access to courts, regulators, statutory adjudication or other non-waivable remedies.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>16. Changes and contact</Text>
          <Text style={styles.paragraph}>Material changes will be communicated as required by law and renewed acceptance obtained where required. Changes do not retroactively remove accrued rights. Contact MiPropertyGuru through the in-app Support section for questions, complaints or safety reports.</Text>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            By using MiPropertyGuru, you agree to these Terms of Service.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  placeholder: {
    width: 32,
  },
  content: {
    flex: 1,
    padding: 16,
  },
  lastUpdated: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 20,
    fontStyle: 'italic',
  },
  section: {
    marginBottom: 24,
    backgroundColor: colors.paper,
    padding: 16,
    borderRadius: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 12,
  },
  subTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginTop: 12,
    marginBottom: 8,
  },
  paragraph: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 22,
    marginBottom: 8,
  },
  bulletPoint: {
    fontSize: 14,
    color: colors.text,
    lineHeight: 24,
    marginLeft: 8,
  },
  important: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '600',
    lineHeight: 22,
    marginVertical: 8,
    backgroundColor: '#FFF3EB',
    padding: 12,
    borderRadius: 8,
  },
  footer: {
    marginTop: 20,
    marginBottom: 40,
    padding: 16,
    backgroundColor: colors.paper,
    borderRadius: 12,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
