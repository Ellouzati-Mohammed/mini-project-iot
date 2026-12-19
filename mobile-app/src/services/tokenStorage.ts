
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'smart_parking_token';
const USER_KEY = 'smart_parking_user';

export async function saveAuthData(token: string, user: object) {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, token],
    [USER_KEY, JSON.stringify(user)],
  ]);
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function getUser() {
  const user = await AsyncStorage.getItem(USER_KEY);
  return user ? JSON.parse(user) : null;
}

export async function clearAuthData() {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}
