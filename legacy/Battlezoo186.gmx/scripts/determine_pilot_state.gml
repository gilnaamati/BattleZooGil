p = argument0

with p
    {
     if state = "in_space"
        {
        if current_pusher != 0
            {
            state = "on_planet" 
            }
        if my_ship.id != self.id
            {
            state = "on_ship"
            }    
        }
    else if state = "on_planet" 
        {
        if space_down_time > 0
            {
            state = "jumping";
            }
        if my_ship.id != self.id
            {
            state = "on_ship";
            }      
        }
    else if state = "on_ship"
        {
        current_pusher = 0;
        if space_down_time > 0
            {
            state = "jumping";
            }
        if my_ship.id = self.id
            {
            state = "in_space"
            } 
        }   
    else if state = "jumping"
        {
        current_pusher = 0;
        if space_down_time = 0
            {
            state = "in_space";
            }
        if my_ship.id != self.id
            {
            state = "on_ship"
            } 
        }        
    }