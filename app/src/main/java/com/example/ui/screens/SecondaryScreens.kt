package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.core.AppConfig
import com.example.data.model.DecisionType
import com.example.ui.components.FoodImageContent
import com.example.ui.theme.CriticalRed
import com.example.ui.theme.CriticalRedDark
import com.example.ui.theme.CriticalRedSoft
import com.example.ui.theme.HairlineGray
import com.example.ui.theme.InkMuted
import com.example.ui.theme.InkPrimary
import com.example.ui.theme.InkSecondary
import com.example.ui.theme.PositiveGreen
import com.example.ui.theme.PositiveGreenDark
import com.example.ui.theme.PositiveGreenSoft
import com.example.ui.theme.SurfaceWhite
import com.example.ui.theme.UsdaBadgeBlue
import com.example.ui.viewmodel.ScanViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuthScreen(
    viewModel: ScanViewModel,
    onBack: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var isRegisterMode by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }

    Scaffold(
        containerColor = SurfaceWhite,
        topBar = {
            TopAppBar(
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("auth_back_button")) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Voltar")
                    }
                },
                title = { Text("Conta & Sincronização Supabase") }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = 520.dp).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Status card of Supabase & Cloudflare integration
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = if (AppConfig.isSupabaseConfigured) PositiveGreenSoft else CriticalRedSoft,
                    border = BorderStroke(1.dp, if (AppConfig.isSupabaseConfigured) PositiveGreen else CriticalRed)
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = if (AppConfig.isSupabaseConfigured) Icons.Filled.CloudDone else Icons.Filled.CloudOff,
                            contentDescription = null,
                            tint = if (AppConfig.isSupabaseConfigured) PositiveGreen else CriticalRed
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text(
                                text = if (AppConfig.isSupabaseConfigured) "Supabase conectado" else "Chaves pendentes no Secrets",
                                style = MaterialTheme.typography.labelLarge,
                                color = InkPrimary
                            )
                            Text(
                                text = if (AppConfig.isSupabaseConfigured) {
                                    "URL: ${AppConfig.supabaseUrl}"
                                } else {
                                    "Configure SUPABASE_ANON_KEY, CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN no painel Secrets do AI Studio."
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = InkSecondary
                            )
                        }
                    }
                }

                if (state.session.isAuthenticated) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = SurfaceWhite,
                        border = BorderStroke(1.dp, HairlineGray)
                    ) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(18.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(state.session.displayName, style = MaterialTheme.typography.titleLarge)
                            Text(state.session.email, style = MaterialTheme.typography.bodyMedium, color = InkMuted)
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.EmojiEvents, contentDescription = null, tint = PositiveGreen)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "${state.session.points} pontos de leitura consciente",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = PositiveGreenDark
                                )
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Filled.AccountBalanceWallet, contentDescription = null, tint = PositiveGreen)
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "${state.session.credits} créditos IA (${state.session.credits / 5} análises)",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = PositiveGreenDark
                                    )
                                }
                                TextButton(onClick = { viewModel.openCreditsModal() }) {
                                    Text("Depositar PIX")
                                }
                            }
                            Spacer(modifier = Modifier.height(6.dp))
                            OutlinedButton(
                                onClick = { viewModel.signOut() },
                                modifier = Modifier.fillMaxWidth().testTag("logout_button")
                            ) {
                                Icon(Icons.Filled.Logout, contentDescription = null)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Sair da conta")
                            }
                        }
                    }
                } else {
                    Text(
                        text = if (isRegisterMode) "Criar nova conta" else "Entrar com e-mail e senha",
                        style = MaterialTheme.typography.titleLarge
                    )
                    if (isRegisterMode) {
                        OutlinedTextField(
                            value = displayName,
                            onValueChange = { displayName = it },
                            label = { Text("Nome de exibição") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().testTag("auth_name_input")
                        )
                    }
                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = { Text("E-mail") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("auth_email_input")
                    )
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Senha") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("auth_password_input")
                    )

                    state.authError?.let { err ->
                        Text(text = err, color = CriticalRed, style = MaterialTheme.typography.bodySmall)
                    }

                    Button(
                        onClick = {
                            if (isRegisterMode) {
                                viewModel.signUp(email, password, displayName, onBack)
                            } else {
                                viewModel.signIn(email, password, onBack)
                            }
                        },
                        enabled = !state.authBusy && email.isNotBlank() && password.length >= 6,
                        colors = ButtonDefaults.buttonColors(containerColor = PositiveGreen),
                        modifier = Modifier.fillMaxWidth().height(50.dp).testTag("auth_submit_button")
                    ) {
                        if (state.authBusy) {
                            CircularProgressIndicator(color = SurfaceWhite, modifier = Modifier.size(20.dp))
                        } else {
                            Text(if (isRegisterMode) "Criar Conta" else "Entrar")
                        }
                    }

                    TextButton(
                        onClick = { isRegisterMode = !isRegisterMode },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text(
                            if (isRegisterMode) "Já tenho conta — Fazer login"
                            else "Não tem conta? Criar agora"
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PersonalListsScreen(
    viewModel: ScanViewModel,
    onBack: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var selectedTab by remember { mutableIntStateOf(0) }

    val filtered = remember(state.personalLists, selectedTab) {
        val target = if (selectedTab == 0) DecisionType.GOOD else DecisionType.BAD
        state.personalLists.filter { it.decision == target }
    }

    Scaffold(
        containerColor = SurfaceWhite,
        topBar = {
            TopAppBar(
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("lists_back_button")) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Voltar")
                    }
                },
                title = { Text("Minhas Listas Pessoais") }
            )
        }
    ) { padding ->
        Column(modifier = Modifier.fillMaxSize().padding(padding)) {
            TabRow(selectedTabIndex = selectedTab) {
                Tab(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    text = { Text("Lista Verde (${state.personalLists.count { it.decision == DecisionType.GOOD }})") },
                    icon = { Icon(Icons.Filled.VerifiedUser, contentDescription = null, tint = PositiveGreen) }
                )
                Tab(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    text = { Text("Lista Vermelha (${state.personalLists.count { it.decision == DecisionType.BAD }})") },
                    icon = { Icon(Icons.Filled.Shield, contentDescription = null, tint = CriticalRed) }
                )
            }

            if (filtered.isEmpty()) {
                Column(
                    modifier = Modifier.fillMaxSize().padding(24.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        imageVector = if (selectedTab == 0) Icons.Filled.CheckCircle else Icons.Filled.Shield,
                        contentDescription = null,
                        tint = if (selectedTab == 0) PositiveGreen else CriticalRed,
                        modifier = Modifier.size(48.dp)
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = if (selectedTab == 0) {
                            "Nenhum alimento na Lista Verde ainda. Toque em 'BOM PARA MIM' na tela principal."
                        } else {
                            "Nenhum alimento na Lista Vermelha ainda. Toque em 'RUIM PARA MIM' na tela principal."
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = InkMuted
                    )
                }
            } else {
                LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    items(filtered, key = { it.id }) { item ->
                        val isGreen = item.decision == DecisionType.GOOD
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = if (isGreen) PositiveGreenSoft.copy(alpha = 0.55f) else CriticalRedSoft.copy(alpha = 0.55f),
                            border = BorderStroke(1.dp, if (isGreen) PositiveGreen else CriticalRed),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                FoodImageContent(
                                    imageUrl = item.imageUrl,
                                    localUri = item.localUri,
                                    localDrawableRes = item.localDrawableRes,
                                    contentDescription = item.foodName,
                                    modifier = Modifier.size(60.dp).clip(RoundedCornerShape(10.dp))
                                )
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = item.foodName,
                                        style = MaterialTheme.typography.titleMedium,
                                        color = InkPrimary
                                    )
                                    Text(
                                        text = item.nutritionTags.joinToString(" · "),
                                        style = MaterialTheme.typography.bodySmall,
                                        color = InkSecondary
                                    )
                                    Text(
                                        text = "${item.decision.label} · ${item.decidedAtLabel}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (isGreen) PositiveGreenDark else CriticalRedDark
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FoodDatabaseSearchScreen(
    viewModel: ScanViewModel,
    onBack: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var query by remember { mutableStateOf("cheeseburger") }

    LaunchedEffect(Unit) {
        if (state.externalDbResults.isEmpty() && !state.isSearchingExternalDb) {
            viewModel.searchFoodDatabases(query)
        }
    }

    Scaffold(
        containerColor = SurfaceWhite,
        topBar = {
            TopAppBar(
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("db_back_button")) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Voltar")
                    }
                },
                title = { Text("Open Food Facts & USDA") }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(horizontal = 16.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = { Text("Buscar alimento (ex: iogurte, pizza, aveia)") },
                    singleLine = true,
                    modifier = Modifier.weight(1f).testTag("food_db_search_input")
                )
                Button(
                    onClick = { viewModel.searchFoodDatabases(query) },
                    enabled = !state.isSearchingExternalDb && query.isNotBlank(),
                    modifier = Modifier.height(54.dp).testTag("food_db_search_button")
                ) {
                    Icon(Icons.Filled.Search, contentDescription = "Buscar")
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            if (state.isSearchingExternalDb) {
                Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            }

            state.externalSearchError?.let { err ->
                Text(text = err, style = MaterialTheme.typography.bodySmall, color = CriticalRed)
            }

            LazyColumn(
                contentPadding = PaddingValues(vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(state.externalDbResults, key = { "${it.source}_${it.externalId}" }) { record ->
                    Surface(
                        onClick = {
                            viewModel.loadExternalRecordAsCurrentFood(record)
                            onBack()
                        },
                        shape = RoundedCornerShape(14.dp),
                        color = SurfaceWhite,
                        border = BorderStroke(1.dp, HairlineGray),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(12.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(50),
                                    color = if (record.source == "Open Food Facts") PositiveGreenSoft else UsdaBadgeBlue
                                ) {
                                    Text(
                                        text = record.source,
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = InkPrimary,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }
                                record.nutriScore?.let { score ->
                                    Text("Nutri-Score: $score", style = MaterialTheme.typography.labelSmall, color = PositiveGreenDark)
                                }
                            }
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(record.name, style = MaterialTheme.typography.titleMedium, color = InkPrimary)
                            Text(
                                text = "${record.brand} · ${record.caloriesPer100g ?: "-"} kcal/100g · Sódio: ${record.sodiumMgPer100g ?: "-"} mg",
                                style = MaterialTheme.typography.bodySmall,
                                color = InkMuted
                            )
                            if (record.nutritionTags.isNotEmpty()) {
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = record.nutritionTags.joinToString(" · "),
                                    style = MaterialTheme.typography.labelSmall,
                                    color = CriticalRedDark
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
