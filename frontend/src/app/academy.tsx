import { Redirect } from 'expo-router';

export default function LegacyDepartment() {
  return <Redirect href={{ pathname: '/habits', params: { group: 'academy' } }} />;
}
