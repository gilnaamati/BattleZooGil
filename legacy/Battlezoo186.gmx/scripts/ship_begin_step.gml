with argument0
{ 
    if global.replay = false
    {
        reset_controls(self.id); //reset controls
        if pilot = "player" // player controls
        {
        
            
                player_controls(my_pilot.id);
            
            max_speed = real(ds_vlookup(global.ship_grid,"name",name,"max_speed")) * ds_map_find_value(global.game_data_map,"player_speed_factor")
            t_max_speed = real(ds_vlookup(global.ship_grid,"name",name,"turn_max_speed")) * ds_map_find_value(global.game_data_map,"player_turn_factor");
            
            if collision_circle(x,y,30,my_pilot.id,false,true) = noone
            {
                pilot = "ai";
                max_speed = real(ds_vlookup(global.ship_grid,"name",name,"max_speed")) ;
                t_max_speed = real(ds_vlookup(global.ship_grid,"name",name,"turn_max_speed")) ;
            }
            
        }
        else if pilot = "ai" //state machine
        {
            
               // ai_check_order(self.id);
            
            switch (state)
            {
                case "ready": ai_ready(self.id); break;
                case "attacking":ai_attack(self.id); break;
                case "patrolling":ai_patrol(self.id); break;
                case "following":ai_follow(self.id); break;
                case "picking_up":ai_pickup(self.id); break;
                
            }
        }
        
         var replay_data = ""
       
        if up != p_up
        {       
            var replay_data = replay_data + "u";
        }
        
        if down != p_down
        {
            var replay_data = replay_data + "d";
        }
        
        if left != p_left
        {
            var replay_data = replay_data + "l";
        }
        
        if right != p_right
        {
            var replay_data = replay_data + "r";
        }
             
        p_right = right;
        p_left = left;
        p_down = down;
        p_up = up;
       
        record_replay_data(self.id,replay_data);
    
    }      
    else if global.replay = true
    {
        get_replay_controls(self.id);    
        
        if pilot = "player" // player controls
        {
                  
            max_speed = real(ds_vlookup(global.ship_grid,"name",name,"max_speed")) * ds_map_find_value(global.game_data_map,"player_speed_factor")
            t_max_speed = real(ds_vlookup(global.ship_grid,"name",name,"turn_max_speed")) * ds_map_find_value(global.game_data_map,"player_turn_factor");
            
            if collision_circle(x,y,30,my_pilot.id,false,true) = noone
            {
                pilot = "ai";
                max_speed = real(ds_vlookup(global.ship_grid,"name",name,"max_speed")) ;
                t_max_speed = real(ds_vlookup(global.ship_grid,"name",name,"turn_max_speed")) ;
            }
            
        }        
    }
   
    if x < 0 - room_min_wrap || x > room_width + room_min_wrap || y < 0 - room_min_wrap || y > room_height + room_min_wrap
    {
        var f_x = 0
        var f_y = 0
    
        if x < 0
        {
             f_x = 1;
        }
        else if x >= 0
        {
            f_x = -1
        }
        if y < 0
        {
            f_y = 1;
        }
        else if x >= 0
        {
            f_y = -1
        }
        
        if wrap_is_on
        {
            move_wrap(true, true,0)
            x += room_min_wrap * f_x ;
            y += room_min_wrap * f_y ;
        }
        else 
        {
            hp = -100;
        }
    
    }
    
    if pilot = "player" 
    {
        if my_pilot.shoot_pressed = true
        {
             if loaded > 0
             {
                 shoot_bullet(self.id)
                 loaded -= 1;         
             }
        
        }
    
    }
    else if pilot = "ai"
    {
        if shoot = false
        {
            //alarm[0] = 10;   
        }
    
    }
 
}