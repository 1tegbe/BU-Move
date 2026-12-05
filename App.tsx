import React from 'react';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HelpCircle, Home, Receipt, User } from 'lucide-react-native';

import { BuMoveProvider, useBuMove } from './src/context/BuMoveContext';
import {
  ChooseRideScreen,
  FindingKekeScreen,
  HomeScreen,
  MapPickerScreen,
  OnTripScreen,
  PlanRideScreen,
  ReviewRideScreen,
  TripCompleteScreen,
} from './src/screens/StudentBookingScreens';
import { ActivityScreen, HelpScreen, ProfileScreen } from './src/screens/StudentTabScreens';
import { DriverScreen } from './src/screens/DriverScreen';
import { AdminScreen } from './src/screens/AdminScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { OnboardingScreen, WelcomeScreen } from './src/screens/WelcomeScreen';
import { SplashScreen } from './src/screens/SplashScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0A0A0A',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: { height: 64, paddingBottom: 8, paddingTop: 6 },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ActivityTab"
        component={ActivityScreen}
        options={{
          title: 'Activity',
          tabBarIcon: ({ color, size }) => <Receipt color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="HelpTab"
        component={HelpScreen}
        options={{
          title: 'Help',
          tabBarIcon: ({ color, size }) => <HelpCircle color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}

function AppNavigation() {
  const { authReady, accountReady, identity, hasActiveSession } = useBuMove();
  const [minimumSplashComplete, setMinimumSplashComplete] = React.useState(false);
  const [onboarding, setOnboarding] = React.useState<{
    key: string;
    complete: boolean;
  } | null>(null);
  const onboardingKey = identity
    ? `bu-move-onboarding-v1:${identity.role}:${identity.userId}`
    : null;

  React.useEffect(() => {
    const timer = setTimeout(() => setMinimumSplashComplete(true), 1200);
    return () => clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    let active = true;
    if (!identity || !onboardingKey) {
      setOnboarding(null);
      return () => {
        active = false;
      };
    }

    setOnboarding(null);
    AsyncStorage.getItem(onboardingKey)
      .then((value) => {
        if (active) {
          setOnboarding({ key: onboardingKey, complete: value === 'complete' });
        }
      })
      .catch((error: unknown) => {
        console.warn('Unable to read onboarding status:', error);
        if (active) setOnboarding({ key: onboardingKey, complete: false });
      });

    return () => {
      active = false;
    };
  }, [identity, onboardingKey]);

  if (!authReady || !accountReady || !minimumSplashComplete) {
    return <SplashScreen />;
  }

  if (identity && (!onboarding || onboarding.key !== onboardingKey)) {
    return <SplashScreen />;
  }

  if (identity && onboarding && !onboarding.complete) {
    return (
      <OnboardingScreen
        role={identity.role}
        onComplete={() => {
          if (!onboardingKey) return;
          setOnboarding({ key: onboardingKey, complete: true });
          AsyncStorage.setItem(onboardingKey, 'complete').catch((error: unknown) => {
            console.warn('Unable to save onboarding status:', error);
          });
        }}
      />
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator
        key={identity?.role ?? 'signed-out'}
        initialRouteName={
          identity
            ? identity.role === 'admin'
              ? 'AdminHome'
              : identity.role === 'driver'
                ? 'DriverHome'
                : 'MainTabs'
            : hasActiveSession
              ? 'SignIn'
              : 'Welcome'
        }
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          animationDuration: 220,
        }}
      >
        {!identity ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="SignIn" component={LoginScreen} />
          </>
        ) : identity.role === 'admin' ? (
          <Stack.Screen name="AdminHome" component={AdminScreen} />
        ) : identity.role === 'driver' ? (
          <Stack.Screen name="DriverHome" component={DriverScreen} />
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="PlanRide" component={PlanRideScreen} />
            <Stack.Screen name="MapPicker" component={MapPickerScreen} />
            <Stack.Screen name="ChooseRide" component={ChooseRideScreen} />
            <Stack.Screen name="ReviewRide" component={ReviewRideScreen} />
            <Stack.Screen name="FindingKeke" component={FindingKekeScreen} />
            <Stack.Screen name="OnTrip" component={OnTripScreen} />
            <Stack.Screen name="TripComplete" component={TripCompleteScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <BuMoveProvider>
        <AppNavigation />
      </BuMoveProvider>
    </SafeAreaProvider>
  );
}
