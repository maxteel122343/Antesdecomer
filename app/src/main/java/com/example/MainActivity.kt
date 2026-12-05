package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.ui.components.CreditsDepositModal
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.CameraScannerScreen
import com.example.ui.screens.ChatAiScreen
import com.example.ui.screens.FoodDatabaseSearchScreen
import com.example.ui.screens.PersonalListsScreen
import com.example.ui.screens.ScanFoodScreen
import com.example.ui.theme.EscanearAlimentoTheme
import com.example.ui.viewmodel.ScanViewModel

object AppRoutes {
    const val ROUTE_SCAN = "scan_food"
    const val ROUTE_CAMERA = "camera_scanner"
    const val ROUTE_CHAT_AI = "chat_ai"
    const val ROUTE_AUTH = "auth"
    const val ROUTE_LISTS = "personal_lists"
    const val ROUTE_FOOD_DB = "food_databases"
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            EscanearAlimentoTheme {
                val navController = rememberNavController()
                val scanViewModel: ScanViewModel = viewModel()
                val uiState by scanViewModel.uiState.collectAsStateWithLifecycle()

                NavHost(
                    navController = navController,
                    startDestination = AppRoutes.ROUTE_SCAN
                ) {
                    composable(AppRoutes.ROUTE_SCAN) {
                        ScanFoodScreen(
                            viewModel = scanViewModel,
                            onNavigateToCamera = { navController.navigate(AppRoutes.ROUTE_CAMERA) },
                            onNavigateToChatAi = { navController.navigate(AppRoutes.ROUTE_CHAT_AI) },
                            onNavigateToAuth = { navController.navigate(AppRoutes.ROUTE_AUTH) },
                            onNavigateToLists = { navController.navigate(AppRoutes.ROUTE_LISTS) },
                            onNavigateToFoodDb = { navController.navigate(AppRoutes.ROUTE_FOOD_DB) }
                        )
                    }
                    composable(AppRoutes.ROUTE_CAMERA) {
                        CameraScannerScreen(
                            viewModel = scanViewModel,
                            onPhotoCaptured = { uri -> scanViewModel.processScannedPhoto(uri) },
                            onNavigateToHistory = { navController.navigate(AppRoutes.ROUTE_LISTS) },
                            onNavigateToProfile = { navController.navigate(AppRoutes.ROUTE_AUTH) },
                            onNavigateToFoodDb = { navController.navigate(AppRoutes.ROUTE_FOOD_DB) },
                            onNavigateToChatAi = { navController.navigate(AppRoutes.ROUTE_CHAT_AI) },
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable(AppRoutes.ROUTE_CHAT_AI) {
                        ChatAiScreen(
                            viewModel = scanViewModel,
                            onBack = { navController.popBackStack() },
                            onNavigateToFeed = {
                                navController.popBackStack(AppRoutes.ROUTE_SCAN, inclusive = false)
                            },
                            onNavigateToExplore = { navController.navigate(AppRoutes.ROUTE_FOOD_DB) },
                            onNavigateToMeals = { navController.navigate(AppRoutes.ROUTE_LISTS) },
                            onNavigateToProfile = { navController.navigate(AppRoutes.ROUTE_AUTH) }
                        )
                    }
                    composable(AppRoutes.ROUTE_AUTH) {
                        AuthScreen(
                            viewModel = scanViewModel,
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable(AppRoutes.ROUTE_LISTS) {
                        PersonalListsScreen(
                            viewModel = scanViewModel,
                            onBack = { navController.popBackStack() }
                        )
                    }
                    composable(AppRoutes.ROUTE_FOOD_DB) {
                        FoodDatabaseSearchScreen(
                            viewModel = scanViewModel,
                            onBack = { navController.popBackStack() }
                        )
                    }
                }

                if (uiState.showCreditsModal) {
                    CreditsDepositModal(
                        currentCredits = uiState.session.credits,
                        isAuthenticated = uiState.session.isAuthenticated,
                        packages = uiState.creditPackages,
                        selectedPackageId = uiState.selectedPackageId,
                        paymentState = uiState.pixPaymentState,
                        transactions = uiState.creditTransactions,
                        onSelectPackage = scanViewModel::selectCreditPackage,
                        onGeneratePix = scanViewModel::initiatePixPayment,
                        onCheckStatusNow = scanViewModel::checkPixStatusManually,
                        onResetPayment = scanViewModel::resetPixPaymentFlow,
                        onNavigateToAuth = {
                            scanViewModel.closeCreditsModal()
                            navController.navigate(AppRoutes.ROUTE_AUTH)
                        },
                        onDismiss = scanViewModel::closeCreditsModal
                    )
                }
            }
        }
    }
}
